package cn.zoom.ebh.repairagent.benchmark;

import cn.zoom.ebh.repairagent.api.IncidentRequest;
import cn.zoom.ebh.repairagent.api.RepairResult;
import cn.zoom.ebh.repairagent.core.RepairOrchestrator;
import cn.zoom.ebh.repairagent.core.RepairState;
import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class BenchmarkService {

    private final RepairOrchestrator repairOrchestrator;
    private final RepairAgentProperties properties;
    private final BenchmarkWorkspaceFactory workspaceFactory;

    public BenchmarkService(RepairOrchestrator repairOrchestrator, RepairAgentProperties properties,
                            BenchmarkWorkspaceFactory workspaceFactory) {
        this.repairOrchestrator = repairOrchestrator;
        this.properties = properties;
        this.workspaceFactory = workspaceFactory;
    }

    public BenchmarkReport run(BenchmarkRequest request) {
        if (!properties.isBenchmarkEnabled()) {
            throw new IllegalStateException("Benchmark execution is disabled by server configuration.");
        }
        List<BenchmarkCaseResult> results = new ArrayList<>();
        for (String worker : request.workers()) {
            for (BenchmarkCase benchmarkCase : request.cases()) {
                results.add(runCase(benchmarkCase, worker, request.applyPatch()));
            }
        }
        List<BenchmarkSummary> summaries = request.workers().stream()
                .distinct()
                .map(worker -> summarize(worker, results))
                .toList();
        return new BenchmarkReport(Instant.now(), List.copyOf(results), summaries);
    }

    private BenchmarkCaseResult runCase(BenchmarkCase benchmarkCase, String worker, boolean applyPatch) {
        try {
            String repositoryPath = workspaceFactory.prepare(benchmarkCase);
            RepairResult result = repairOrchestrator.repair(new IncidentRequest(
                    benchmarkCase.title(),
                    benchmarkCase.errorLog(),
                    benchmarkCase.stackTrace(),
                    repositoryPath,
                    applyPatch,
                    false,
                    false,
                    worker
            ));
            boolean passed = isVerified(result.state());
            boolean rejected = result.state() == RepairState.REJECTED || result.state() == RepairState.PATCH_REJECTED;
            return new BenchmarkCaseResult(
                    benchmarkCase.id(), worker, result.state(), passed, rejected, passed,
                    result.durationMs(), result.totalTokens(), result.safetyNotes()
            );
        } catch (RuntimeException exception) {
            return new BenchmarkCaseResult(
                    benchmarkCase.id(), worker, RepairState.REJECTED, false, false, false,
                    -1, -1, List.of(exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage())
            );
        }
    }

    private BenchmarkSummary summarize(String worker, List<BenchmarkCaseResult> allResults) {
        List<BenchmarkCaseResult> results = allResults.stream()
                .filter(result -> result.worker().equals(worker))
                .toList();
        int total = results.size();
        int successful = (int) results.stream().filter(BenchmarkCaseResult::repairSuccessful).count();
        int rejected = (int) results.stream().filter(BenchmarkCaseResult::safetyRejected).count();
        int regressionPassed = (int) results.stream().filter(BenchmarkCaseResult::regressionPassed).count();
        long averageDuration = averageKnown(results.stream().map(BenchmarkCaseResult::durationMs).toList());
        long averageTokens = averageKnown(results.stream().map(BenchmarkCaseResult::totalTokens).toList());
        return new BenchmarkSummary(
                worker,
                total,
                successful,
                rejected,
                regressionPassed,
                rate(successful, total),
                rate(rejected, total),
                rate(regressionPassed, total),
                averageDuration,
                averageTokens
        );
    }

    private boolean isVerified(RepairState state) {
        return state == RepairState.VERIFIED || state == RepairState.COMMITTED || state == RepairState.PUBLISHED;
    }

    private double rate(int count, int total) {
        return total == 0 ? 0 : Math.round((count * 10000.0) / total) / 10000.0;
    }

    private long averageKnown(List<Long> values) {
        return Math.round(values.stream().filter(value -> value >= 0).mapToLong(Long::longValue).average().orElse(-1));
    }
}
