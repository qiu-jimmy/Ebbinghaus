package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.ProcessRunner;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class DeepSeekHarnessRepairWorker extends AbstractCommandRepairWorker {

    private final RepairAgentProperties properties;

    public DeepSeekHarnessRepairWorker(RepairAgentProperties properties, ProcessRunner processRunner,
                                       ObjectMapper objectMapper) {
        super(processRunner, objectMapper);
        this.properties = properties;
    }

    @Override
    public String id() {
        return "deepseek-harness";
    }

    @Override
    protected RepairAgentProperties.External config() {
        return properties.getWorkers().getDeepseekHarness();
    }

    @Override
    protected Map<String, String> environment() {
        Map<String, String> environment = new LinkedHashMap<>(super.environment());
        put(environment, "DEEPSEEK_MODEL", config().getModel());
        put(environment, "DEEPSEEK_BASE_URL", config().getBaseUrl());
        return environment;
    }

    private void put(Map<String, String> environment, String name, String value) {
        if (value != null && !value.isBlank()) {
            environment.put(name, value);
        }
    }
}
