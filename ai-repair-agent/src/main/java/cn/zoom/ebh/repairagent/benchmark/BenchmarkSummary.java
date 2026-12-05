package cn.zoom.ebh.repairagent.benchmark;

public record BenchmarkSummary(
        String worker,
        int totalCases,
        int successfulRepairs,
        int safetyRejections,
        int regressionPasses,
        double repairSuccessRate,
        double safetyRejectionRate,
        double regressionPassRate,
        long averageDurationMs,
        long averageTokens
) {
}
