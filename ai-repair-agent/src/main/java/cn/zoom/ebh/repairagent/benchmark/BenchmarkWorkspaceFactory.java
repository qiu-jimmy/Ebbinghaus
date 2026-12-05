package cn.zoom.ebh.repairagent.benchmark;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.ProcessRunner;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

@Component
public class BenchmarkWorkspaceFactory {

    private final RepairAgentProperties properties;
    private final ProcessRunner processRunner;

    public BenchmarkWorkspaceFactory(RepairAgentProperties properties, ProcessRunner processRunner) {
        this.properties = properties;
        this.processRunner = processRunner;
    }

    public String prepare(BenchmarkCase benchmarkCase) {
        if (benchmarkCase.faultPatch() == null || benchmarkCase.faultPatch().isBlank()) {
            return benchmarkCase.repositoryPath();
        }
        Path source = Path.of(benchmarkCase.repositoryPath()).toAbsolutePath().normalize();
        Path root = properties.getWorkspaceRoot().resolve("benchmark-sources").toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to create benchmark workspace root.", exception);
        }
        Path prepared = root.resolve(benchmarkCase.id() + "-" + UUID.randomUUID().toString().substring(0, 8));
        require(processRunner.run(root, List.of("git", "clone", "--no-hardlinks", source.toString(), prepared.toString())),
                "Unable to clone benchmark source");
        if (benchmarkCase.baseRevision() != null && !benchmarkCase.baseRevision().isBlank()) {
            require(processRunner.run(prepared, List.of("git", "checkout", "--detach", benchmarkCase.baseRevision())),
                    "Unable to check out benchmark base revision");
        }
        Path patchFile = prepared.resolve("benchmark-fault.patch");
        try {
            Files.writeString(patchFile, benchmarkCase.faultPatch());
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to write benchmark fault patch.", exception);
        }
        require(processRunner.run(prepared, List.of("git", "apply", "--check", patchFile.toString())),
                "Benchmark fault patch is invalid");
        require(processRunner.run(prepared, List.of("git", "apply", patchFile.toString())),
                "Unable to inject benchmark fault");
        try {
            Files.deleteIfExists(patchFile);
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to remove benchmark patch artifact.", exception);
        }
        require(processRunner.run(prepared, List.of("git", "add", "-A")), "Unable to stage benchmark fault");
        require(processRunner.run(prepared, List.of(
                "git", "-c", "user.name=Repair Benchmark", "-c", "user.email=benchmark@local",
                "commit", "-m", "test(benchmark): inject " + benchmarkCase.id()
        )), "Unable to commit benchmark fault");
        return prepared.toString();
    }

    private void require(ProcessRunner.CommandResult result, String message) {
        if (!result.succeeded()) {
            throw new IllegalStateException(message + ": " + result.output());
        }
    }
}
