package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.api.IncidentRequest;
import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class OpenAiCompatibleModelClient {

    private final RepairAgentProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();

    public OpenAiCompatibleModelClient(RepairAgentProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    public RepairProposal propose(IncidentRequest incident, String repositoryContext) {
        return proposeWithUsage(incident, repositoryContext).proposal();
    }

    public ModelCallResult proposeWithUsage(IncidentRequest incident, String repositoryContext) {
        RepairAgentProperties.Model model = properties.getModel();
        if (model.getBaseUrl().isBlank() || model.getApiKey().isBlank() || model.getName().isBlank()) {
            throw new IllegalStateException("Model is not configured. Set REPAIR_AGENT_MODEL_BASE_URL, REPAIR_AGENT_MODEL_API_KEY, and REPAIR_AGENT_MODEL_NAME.");
        }

        try {
            String prompt = """
                    You are a guarded Java production repair agent. Analyze the incident and return JSON only.
                    Do not modify configuration, deployment, authentication, database migrations, or SQL.
                    Return exactly: summary, rootCause, risk, testPlan, patch.
                    patch must be a unified git diff that changes only src/main/java and src/test/java.
                    Include at least one regression test. If a safe repair is not possible, return an empty patch and explain why.

                    Incident title: %s
                    Error log: %s
                    Stack trace: %s
                    Repository context: %s
                    """.formatted(incident.title(), incident.errorLog(), blankToEmpty(incident.stackTrace()), repositoryContext);
            String requestBody = objectMapper.writeValueAsString(Map.of(
                    "model", model.getName(),
                    "temperature", 0,
                    "messages", List.of(Map.of("role", "user", "content", prompt))
            ));
            HttpRequest request = HttpRequest.newBuilder(URI.create(model.getBaseUrl().replaceAll("/$", "") + "/chat/completions"))
                    .timeout(Duration.ofMinutes(2))
                    .header("Authorization", "Bearer " + model.getApiKey())
                    .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Model request failed with HTTP " + response.statusCode());
            }
            JsonNode root = objectMapper.readTree(response.body());
            String content = root.at("/choices/0/message/content").asText();
            RepairProposal proposal = objectMapper.readValue(stripCodeFence(content), RepairProposal.class);
            long promptTokens = root.at("/usage/prompt_tokens").asLong(-1);
            long completionTokens = root.at("/usage/completion_tokens").asLong(-1);
            return new ModelCallResult(proposal, promptTokens, completionTokens);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to obtain a repair proposal from the model.", exception);
        }
    }

    private String stripCodeFence(String content) {
        String trimmed = content == null ? "" : content.trim();
        if (trimmed.startsWith("```")) {
            int firstLine = trimmed.indexOf('\n');
            int closingFence = trimmed.lastIndexOf("```");
            if (firstLine >= 0 && closingFence > firstLine) {
                return trimmed.substring(firstLine + 1, closingFence).trim();
            }
        }
        return trimmed;
    }

    private String blankToEmpty(String value) {
        return value == null ? "" : value;
    }

    public record ModelCallResult(RepairProposal proposal, long promptTokens, long completionTokens) {
    }
}
