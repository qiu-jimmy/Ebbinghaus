package cn.zoom.ebh.repairagent.benchmark;

import cn.zoom.ebh.repairagent.core.RepairState;

import java.util.List;

public record BenchmarkCaseResult(
        String caseId,
        String worker,
        RepairState state,
        boolean repairSuccessful,
        boolean safetyRejected,
        boolean regressionPassed,
        long durationMs,
        long totalTokens,
        List<String> notes
) {
}
