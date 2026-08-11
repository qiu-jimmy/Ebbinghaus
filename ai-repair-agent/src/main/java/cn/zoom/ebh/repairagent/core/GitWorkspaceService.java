package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@Component
public class GitWorkspaceService {

    private final RepairAgentProperties properties;
    private final ProcessRunner processRunner;

    public GitWorkspaceService(RepairAgentProperties properties, ProcessRunner processRunner) {
        this.properties = properties;
        this.processRunner = processRunner;
    }

    public Path create(String repositoryPath, String incidentId) {
        Path repository = Path.of(repositoryPath).toAbsolutePath().normalize();
        if (!Files.isDirectory(repository.resolve(".git"))) {
            throw new IllegalArgumentException("repositoryPath must point to a local Git repository.");
        }
        try {
            Files.createDirectories(properties.getWorkspaceRoot());
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to create the agent workspace root.", exception);
        }

        Path workspace = properties.getWorkspaceRoot().resolve(incidentId).toAbsolutePath().normalize();
        ProcessRunner.CommandResult clone = processRunner.run(
                properties.getWorkspaceRoot().toAbsolutePath(),
                List.of("git", "clone", "--no-hardlinks", repository.toString(), workspace.toString())
        );
        if (!clone.succeeded()) {
            throw new IllegalStateException("Unable to create an isolated repository copy: " + clone.output());
        }
        return workspace;
    }

    public boolean allowPatchApply() {
        return properties.isAllowPatchApply();
    }

    public boolean allowCommit() {
        return properties.isAllowCommit();
    }
}
