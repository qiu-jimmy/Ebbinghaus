package cn.zoom.ebh.repairagent.benchmark;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record BenchmarkRequest(
        @NotEmpty @Size(max = 20) List<@Valid BenchmarkCase> cases,
        @NotEmpty @Size(max = 8) List<@Size(max = 40) String> workers,
        boolean applyPatch
) {
}
