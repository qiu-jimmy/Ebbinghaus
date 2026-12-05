package cn.zoom.ebh.repairagent.benchmark;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.ProcessRunner;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BenchmarkWorkspaceFactoryTest {

    @TempDir
    Path tempDirectory;

    @Test
    void createsCleanCommittedRepositoryWithInjectedFault() throws Exception {
        RepairAgentProperties properties = new RepairAgentProperties();
        properties.setWorkspaceRoot(tempDirectory.resolve("workspaces"));
        ProcessRunner runner = new ProcessRunner(properties);
        Path repository = tempDirectory.resolve("source");
        Files.createDirectories(repository.resolve("src/main/java/demo"));
        Files.writeString(repository.resolve("src/main/java/demo/Demo.java"), "class Demo { return true; }\n");
        require(runner.run(repository, List.of("git", "init")));
        require(runner.run(repository, List.of("git", "add", "-A")));
        require(runner.run(repository, List.of(
                "git", "-c", "user.name=Test", "-c", "user.email=test@local",
                "commit", "-m", "baseline"
        )));
        String patch = """
                diff --git a/src/main/java/demo/Demo.java b/src/main/java/demo/Demo.java
                --- a/src/main/java/demo/Demo.java
                +++ b/src/main/java/demo/Demo.java
                @@ -1 +1 @@
                -class Demo { return true; }
                +class Demo { return false; }
                """;
        BenchmarkWorkspaceFactory factory = new BenchmarkWorkspaceFactory(properties, runner);

        Path prepared = Path.of(factory.prepare(new BenchmarkCase(
                "boolean-fault", "Wrong result", "expected true", null,
                repository.toString(), "HEAD", patch
        )));

        assertThat(Files.readString(prepared.resolve("src/main/java/demo/Demo.java")))
                .contains("return false");
        assertThat(runner.run(prepared, List.of("git", "status", "--short")).output()).isBlank();
        assertThat(runner.run(prepared, List.of("git", "log", "-1", "--pretty=%s")).output())
                .contains("inject boolean-fault");
    }

    private void require(ProcessRunner.CommandResult result) {
        assertThat(result.succeeded()).as(result.output()).isTrue();
    }
}
