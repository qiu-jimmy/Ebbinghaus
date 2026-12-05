package cn.zoom.ebh.repairagent.benchmark;

import java.time.Instant;
import java.util.List;

public record BenchmarkReport(
        Instant generatedAt,
        List<BenchmarkCaseResult> results,
        List<BenchmarkSummary> summaries
) {
}
