package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.ProcessRunner;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class OpenHandsRepairWorker extends AbstractCommandRepairWorker {

    private final RepairAgentProperties properties;

    public OpenHandsRepairWorker(RepairAgentProperties properties, ProcessRunner processRunner,
                                 ObjectMapper objectMapper) {
        super(processRunner, objectMapper);
        this.properties = properties;
    }

    @Override
    public String id() {
        return "openhands";
    }

    @Override
    public boolean available() {
        return super.available()
                && !config().getScript().isBlank()
                && !config().getApiKey().isBlank()
                && !config().getModel().isBlank();
    }

    @Override
    protected RepairAgentProperties.External config() {
        return properties.getWorkers().getOpenhands();
    }

    @Override
    protected List<String> command(String prompt) {
        if (config().getScript().isBlank()) {
            throw new IllegalStateException("OpenHands worker script is not configured.");
        }
        List<String> command = new ArrayList<>();
        command.add(config().getExecutable());
        command.add(Path.of(config().getScript()).toAbsolutePath().normalize().toString());
        command.addAll(config().getArguments());
        command.add(prompt);
        return command;
    }

    @Override
    protected Map<String, String> environment() {
        Map<String, String> environment = new java.util.LinkedHashMap<>(super.environment());
        put(environment, "LLM_API_KEY", config().getApiKey());
        put(environment, "LLM_MODEL", config().getModel());
        put(environment, "LLM_BASE_URL", config().getBaseUrl());
        return environment;
    }

    private void put(Map<String, String> environment, String name, String value) {
        if (value != null && !value.isBlank()) {
            environment.put(name, value);
        }
    }
}
