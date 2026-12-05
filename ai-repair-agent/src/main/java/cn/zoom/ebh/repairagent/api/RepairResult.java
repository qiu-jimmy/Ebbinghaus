package cn.zoom.ebh.repairagent.api;

import cn.zoom.ebh.repairagent.core.RepairState;

import java.util.List;

public record RepairResult(
        String incidentId,
        RepairState state,
        String workspace,
        String summary,
        String rootCause,
        String testPlan,
        List<String> changedFiles,
        List<String> safetyNotes,
        String pullRequestUrl,
        String validationOutput,
        String worker,
        long durationMs,
        long promptTokens,
        long completionTokens,
        int agentSteps,
        String workerExecutionLog
) {
    public RepairResult(String incidentId, RepairState state, String workspace, String summary, String rootCause,
                        String testPlan, List<String> changedFiles, List<String> safetyNotes,
                        String pullRequestUrl, String validationOutput) {
        this(incidentId, state, workspace, summary, rootCause, testPlan, changedFiles, safetyNotes,
                pullRequestUrl, validationOutput, null, -1, -1, -1, -1, "");
    }

    public long totalTokens() {
        return promptTokens < 0 || completionTokens < 0 ? -1 : promptTokens + completionTokens;
    }
}
