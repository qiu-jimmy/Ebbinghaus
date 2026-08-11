package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;

@Component
public class ProcessRunner {

    private static final int MAX_OUTPUT = 16_000;
    private final RepairAgentProperties properties;

    public ProcessRunner(RepairAgentProperties properties) {
        this.properties = properties;
    }

    public CommandResult run(Path workingDirectory, List<String> command) {
        return run(workingDirectory, command, Map.of());
    }

    public CommandResult run(Path workingDirectory, List<String> command, Map<String, String> environment) {
        try {
            ProcessBuilder processBuilder = new ProcessBuilder(command)
                    .directory(workingDirectory.toFile())
                    .redirectErrorStream(true);
            processBuilder.environment().putAll(environment);
            Process process = processBuilder.start();
            CompletableFuture<String> outputFuture = CompletableFuture.supplyAsync(
                    () -> readOutput(process)
            );
            boolean completed = process.waitFor(properties.getCommandTimeout().toMillis(), TimeUnit.MILLISECONDS);
            if (!completed) {
                process.destroyForcibly();
                return new CommandResult(-1, true, "Command timed out: " + String.join(" ", command));
            }
            return new CommandResult(process.exitValue(), false, outputFuture.get());
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to start command: " + command.get(0), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Command execution was interrupted.", exception);
        } catch (ExecutionException exception) {
            throw new IllegalStateException("Unable to read command output.", exception.getCause());
        }
    }

    private String readOutput(Process process) {
        try {
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            return output.length() > MAX_OUTPUT ? output.substring(output.length() - MAX_OUTPUT) : output;
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to read command output.", exception);
        }
    }

    public record CommandResult(int exitCode, boolean timedOut, String output) {
        public boolean succeeded() {
            return !timedOut && exitCode == 0;
        }
    }
}
