package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.OpenAiCompatibleModelClient;
import org.springframework.stereotype.Component;

@Component
public class LegacyOpenAiRepairWorker implements RepairWorker {

    private final RepairAgentProperties properties;
    private final OpenAiCompatibleModelClient modelClient;

    public LegacyOpenAiRepairWorker(RepairAgentProperties properties, OpenAiCompatibleModelClient modelClient) {
        this.properties = properties;
        this.modelClient = modelClient;
    }

    @Override
    public String id() {
        return "legacy-openai";
    }

    @Override
    public boolean available() {
        RepairAgentProperties.Model model = properties.getModel();
        return !model.getBaseUrl().isBlank() && !model.getApiKey().isBlank() && !model.getName().isBlank();
    }

    @Override
    public RepairWorkerResult execute(RepairWorkerRequest request) {
        long startedAt = System.nanoTime();
        OpenAiCompatibleModelClient.ModelCallResult result = modelClient.proposeWithUsage(
                request.incident(), request.repositoryContext()
        );
        long durationMs = (System.nanoTime() - startedAt) / 1_000_000;
        WorkerMetrics metrics = new WorkerMetrics(
                id(), durationMs, result.promptTokens(), result.completionTokens(), 1
        );
        return new RepairWorkerResult(result.proposal(), metrics, "");
    }
}
