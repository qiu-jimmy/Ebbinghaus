package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.ProcessRunner;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class CodexRepairWorker extends AbstractCommandRepairWorker {

    private final RepairAgentProperties properties;

    public CodexRepairWorker(RepairAgentProperties properties, ProcessRunner processRunner, ObjectMapper objectMapper) {
        super(processRunner, objectMapper);
        this.properties = properties;
    }

    @Override
    public String id() {
        return "codex";
    }

    @Override
    protected RepairAgentProperties.External config() {
        return properties.getWorkers().getCodex();
    }

    @Override
    protected List<String> command(String prompt) {
        List<String> command = new ArrayList<>();
        command.add(config().getExecutable());
        command.addAll(config().getArguments());
        if (!config().getModel().isBlank()) {
            command.add("--model");
            command.add(config().getModel());
        }
        command.add(prompt);
        return command;
    }
}
