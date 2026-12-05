package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.api.IncidentRequest;
import cn.zoom.ebh.repairagent.api.RepairResult;
import cn.zoom.ebh.repairagent.worker.RepairWorker;
import cn.zoom.ebh.repairagent.worker.RepairWorkerRegistry;
import cn.zoom.ebh.repairagent.worker.RepairWorkerRequest;
import cn.zoom.ebh.repairagent.worker.RepairWorkerResult;
import cn.zoom.ebh.repairagent.worker.WorkerMetrics;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

@Service
public class RepairOrchestrator {

    private final PatchSafetyPolicy safetyPolicy;
    private final GitWorkspaceService workspaceService;
    private final RepairWorkerRegistry workerRegistry;
    private final ProcessRunner processRunner;
    private final GitHubDraftPullRequestPublisher pullRequestPublisher;

    public RepairOrchestrator(PatchSafetyPolicy safetyPolicy,
                              GitWorkspaceService workspaceService,
                              RepairWorkerRegistry workerRegistry,
                              ProcessRunner processRunner,
                              GitHubDraftPullRequestPublisher pullRequestPublisher) {
        this.safetyPolicy = safetyPolicy;
        this.workspaceService = workspaceService;
        this.workerRegistry = workerRegistry;
        this.processRunner = processRunner;
        this.pullRequestPublisher = pullRequestPublisher;
    }

    public RepairResult repair(IncidentRequest incident) {
        String incidentId = UUID.randomUUID().toString();
        List<String> incidentRisks = safetyPolicy.incidentRisks(incident.title() + "\n" + incident.errorLog() + "\n" + incident.stackTrace());
        if (!incidentRisks.isEmpty()) {
            return result(incidentId, RepairState.REJECTED, null, null, List.of("High-risk incident terms: " + String.join(", ", incidentRisks)), "");
        }

        RepairWorker worker = workerRegistry.resolve(incident.worker());
        Path workspace = workspaceService.create(incident.repositoryPath(), incidentId);
        RepairWorkerResult workerResult = worker.execute(new RepairWorkerRequest(
                incidentId, incident, workspace, collectRepositoryContext(workspace)
        ));
        RepairProposal proposal = workerResult.proposal();
        if (!"LOW".equalsIgnoreCase(proposal.risk())) {
            return result(incidentId, RepairState.REVIEW_REQUIRED, workspace, workerResult,
                    List.of("Only proposals classified by the model as LOW risk can continue."), "");
        }

        PatchDecision decision = safetyPolicy.inspect(proposal.patch());
        if (!decision.allowed()) {
            return result(incidentId, RepairState.PATCH_REJECTED, workspace, workerResult, decision.notes(), "");
        }
        if (!incident.applyPatch()) {
            return result(incidentId, RepairState.REVIEW_REQUIRED, workspace, workerResult,
                    List.of("Patch generated but applyPatch is false."), "");
        }
        if (!workspaceService.allowPatchApply()) {
            return result(incidentId, RepairState.REVIEW_REQUIRED, workspace, workerResult,
                    List.of("Applying patches is disabled by server configuration."), "");
        }

        Path patchFile = workspace.resolve("agent.patch");
        try {
            Files.writeString(patchFile, proposal.patch());
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to write the generated patch.", exception);
        }
        ProcessRunner.CommandResult check = processRunner.run(workspace, List.of("git", "apply", "--check", patchFile.toString()));
        if (!check.succeeded()) {
            return result(incidentId, RepairState.PATCH_REJECTED, workspace, workerResult,
                    List.of("Git rejected the patch."), check.output());
        }
        ProcessRunner.CommandResult apply = processRunner.run(workspace, List.of("git", "apply", patchFile.toString()));
        if (!apply.succeeded()) {
            return result(incidentId, RepairState.PATCH_REJECTED, workspace, workerResult,
                    List.of("Git could not apply the patch."), apply.output());
        }

        ProcessRunner.CommandResult test = processRunner.run(workspace, List.of("mvn", "test", "-q"));
        if (!test.succeeded()) {
            return result(incidentId, RepairState.VALIDATION_FAILED, workspace, workerResult,
                    List.of("Maven tests failed. The workspace is retained for inspection."), test.output());
        }
        if (!incident.commitVerifiedFix()) {
            return result(incidentId, RepairState.VERIFIED, workspace, workerResult,
                    List.of("Tests passed. Set commitVerifiedFix=true to create a local sandbox commit."), test.output());
        }
        if (!workspaceService.allowCommit()) {
            return result(incidentId, RepairState.VERIFIED, workspace, workerResult,
                    List.of("Tests passed, but sandbox commits are disabled by server configuration."), test.output());
        }

        String branch = "agent/repair-" + incidentId.substring(0, 8);
        ProcessRunner.CommandResult branchResult = processRunner.run(workspace, List.of("git", "checkout", "-b", branch));
        ProcessRunner.CommandResult addResult = processRunner.run(workspace, List.of("git", "add", "src/main/java", "src/test/java"));
        ProcessRunner.CommandResult commitResult = processRunner.run(workspace,
                List.of("git", "-c", "user.name=Ebbinghaus Repair Agent", "-c", "user.email=repair-agent@local", "commit", "-m", "fix(agent): " + incident.title()));
        if (!branchResult.succeeded() || !addResult.succeeded() || !commitResult.succeeded()) {
            return result(incidentId, RepairState.VERIFIED, workspace, workerResult,
                    List.of("Tests passed, but the sandbox commit could not be created."), commitResult.output());
        }
        if (!incident.publishDraftPullRequest()) {
            return result(incidentId, RepairState.COMMITTED, workspace, workerResult,
                    List.of("Sandbox commit created on " + branch + ". Draft PR publishing was not requested."), test.output());
        }
        try {
            String pullRequestUrl = pullRequestPublisher.publish(workspace, branch, proposal);
            return result(incidentId, RepairState.PUBLISHED, workspace, workerResult,
                    List.of("Draft pull request was created. It still requires human review."), test.output(), pullRequestUrl);
        } catch (IllegalStateException exception) {
            return result(incidentId, RepairState.COMMITTED, workspace, workerResult,
                    List.of(exception.getMessage()), test.output());
        }
    }

    private String collectRepositoryContext(Path workspace) {
        ProcessRunner.CommandResult head = processRunner.run(workspace, List.of("git", "log", "-1", "--pretty=%h %s"));
        ProcessRunner.CommandResult status = processRunner.run(workspace, List.of("git", "status", "--short"));
        return "HEAD: " + head.output().trim() + "\nSTATUS: " + status.output().trim();
    }

    private RepairResult result(String incidentId, RepairState state, Path workspace, RepairWorkerResult workerResult,
                                List<String> notes, String validationOutput) {
        return result(incidentId, state, workspace, workerResult, notes, validationOutput, null);
    }

    private RepairResult result(String incidentId, RepairState state, Path workspace, RepairWorkerResult workerResult,
                                List<String> notes, String validationOutput, String pullRequestUrl) {
        RepairProposal proposal = workerResult == null ? null : workerResult.proposal();
        WorkerMetrics metrics = workerResult == null ? null : workerResult.metrics();
        return new RepairResult(
                incidentId,
                state,
                workspace == null ? null : workspace.toString(),
                proposal == null ? null : proposal.summary(),
                proposal == null ? null : proposal.rootCause(),
                proposal == null ? null : proposal.testPlan(),
                proposal == null ? List.of() : safetyPolicy.inspect(proposal.patch()).files(),
                notes,
                pullRequestUrl,
                validationOutput,
                metrics == null ? null : metrics.worker(),
                metrics == null ? -1 : metrics.durationMs(),
                metrics == null ? -1 : metrics.promptTokens(),
                metrics == null ? -1 : metrics.completionTokens(),
                metrics == null ? -1 : metrics.agentSteps(),
                workerResult == null ? "" : workerResult.executionLog()
        );
    }
}
