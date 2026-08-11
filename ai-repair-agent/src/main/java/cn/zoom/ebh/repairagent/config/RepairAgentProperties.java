package cn.zoom.ebh.repairagent.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.file.Path;
import java.time.Duration;

@ConfigurationProperties(prefix = "repair-agent")
public class RepairAgentProperties {

    private Path workspaceRoot = Path.of("./workspaces");
    private Duration commandTimeout = Duration.ofMinutes(5);
    private int maxPatchFiles = 6;
    private boolean allowPatchApply;
    private boolean allowCommit;
    private boolean allowRemotePublish;
    private final Model model = new Model();
    private final Github github = new Github();

    public Path getWorkspaceRoot() {
        return workspaceRoot;
    }

    public void setWorkspaceRoot(Path workspaceRoot) {
        this.workspaceRoot = workspaceRoot;
    }

    public Duration getCommandTimeout() {
        return commandTimeout;
    }

    public void setCommandTimeout(Duration commandTimeout) {
        this.commandTimeout = commandTimeout;
    }

    public int getMaxPatchFiles() {
        return maxPatchFiles;
    }

    public void setMaxPatchFiles(int maxPatchFiles) {
        this.maxPatchFiles = maxPatchFiles;
    }

    public boolean isAllowPatchApply() {
        return allowPatchApply;
    }

    public void setAllowPatchApply(boolean allowPatchApply) {
        this.allowPatchApply = allowPatchApply;
    }

    public boolean isAllowCommit() {
        return allowCommit;
    }

    public void setAllowCommit(boolean allowCommit) {
        this.allowCommit = allowCommit;
    }

    public boolean isAllowRemotePublish() {
        return allowRemotePublish;
    }

    public void setAllowRemotePublish(boolean allowRemotePublish) {
        this.allowRemotePublish = allowRemotePublish;
    }

    public Model getModel() {
        return model;
    }

    public Github getGithub() {
        return github;
    }

    public static class Model {
        private String baseUrl = "";
        private String apiKey = "";
        private String name = "";

        public String getBaseUrl() {
            return baseUrl;
        }

        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl;
        }

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }
    }

    public static class Github {
        private String repository = "";
        private String token = "";
        private String baseBranch = "main";

        public String getRepository() {
            return repository;
        }

        public void setRepository(String repository) {
            this.repository = repository;
        }

        public String getToken() {
            return token;
        }

        public void setToken(String token) {
            this.token = token;
        }

        public String getBaseBranch() {
            return baseBranch;
        }

        public void setBaseBranch(String baseBranch) {
            this.baseBranch = baseBranch;
        }
    }
}
