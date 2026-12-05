package cn.zoom.ebh.repairagent.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties(prefix = "repair-agent")
public class RepairAgentProperties {

    private Path workspaceRoot = Path.of("./workspaces");
    private Duration commandTimeout = Duration.ofMinutes(5);
    private int maxPatchFiles = 6;
    private boolean allowPatchApply;
    private boolean allowCommit;
    private boolean allowRemotePublish;
    private boolean benchmarkEnabled;
    private String defaultWorker = "legacy-openai";
    private final Model model = new Model();
    private final Github github = new Github();
    private final Workers workers = new Workers();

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

    public boolean isBenchmarkEnabled() {
        return benchmarkEnabled;
    }

    public void setBenchmarkEnabled(boolean benchmarkEnabled) {
        this.benchmarkEnabled = benchmarkEnabled;
    }

    public String getDefaultWorker() {
        return defaultWorker;
    }

    public void setDefaultWorker(String defaultWorker) {
        this.defaultWorker = defaultWorker;
    }

    public Model getModel() {
        return model;
    }

    public Github getGithub() {
        return github;
    }

    public Workers getWorkers() {
        return workers;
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

    public static class Workers {
        private final External codex = new External("codex", List.of(
                "exec", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--json",
                "--sandbox", "workspace-write", "--skip-git-repo-check"
        ));
        private final External deepseekHarness = new External("dsh", List.of("--profile", "headless"));
        private final External openhands = new External("python", List.of());

        public External getCodex() {
            return codex;
        }

        public External getDeepseekHarness() {
            return deepseekHarness;
        }

        public External getOpenhands() {
            return openhands;
        }
    }

    public static class External {
        private boolean enabled;
        private String executable;
        private List<String> arguments = new ArrayList<>();
        private String script = "";
        private String apiKey = "";
        private String apiKeyEnvironment = "";
        private String model = "";
        private String baseUrl = "";

        public External(String executable, List<String> arguments) {
            this.executable = executable;
            this.arguments = new ArrayList<>(arguments);
        }

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getExecutable() {
            return executable;
        }

        public void setExecutable(String executable) {
            this.executable = executable;
        }

        public List<String> getArguments() {
            return arguments;
        }

        public void setArguments(List<String> arguments) {
            this.arguments = new ArrayList<>(arguments);
        }

        public String getScript() {
            return script;
        }

        public void setScript(String script) {
            this.script = script;
        }

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getApiKeyEnvironment() {
            return apiKeyEnvironment;
        }

        public void setApiKeyEnvironment(String apiKeyEnvironment) {
            this.apiKeyEnvironment = apiKeyEnvironment;
        }

        public String getModel() {
            return model;
        }

        public void setModel(String model) {
            this.model = model;
        }

        public String getBaseUrl() {
            return baseUrl;
        }

        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl;
        }
    }
}
