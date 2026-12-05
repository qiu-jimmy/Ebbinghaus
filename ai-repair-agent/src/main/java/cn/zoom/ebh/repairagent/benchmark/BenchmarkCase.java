package cn.zoom.ebh.repairagent.benchmark;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BenchmarkCase(
        @NotBlank @Size(max = 80) String id,
        @NotBlank @Size(max = 160) String title,
        @NotBlank @Size(max = 20_000) String errorLog,
        @Size(max = 20_000) String stackTrace,
        @NotBlank String repositoryPath,
        @Size(max = 80) String baseRevision,
        @Size(max = 100_000) String faultPatch
) {
    public BenchmarkCase(String id, String title, String errorLog, String stackTrace, String repositoryPath) {
        this(id, title, errorLog, stackTrace, repositoryPath, null, null);
    }
}
