package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@Component
public class GitHubDraftPullRequestPublisher {

    private final RepairAgentProperties properties;
    private final ProcessRunner processRunner;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();

    public GitHubDraftPullRequestPublisher(RepairAgentProperties properties,
                                           ProcessRunner processRunner,
                                           ObjectMapper objectMapper) {
        this.properties = properties;
        this.processRunner = processRunner;
        this.objectMapper = objectMapper;
    }

    public String publish(Path workspace, String branch, RepairProposal proposal) {
        RepairAgentProperties.Github github = properties.getGithub();
        if (!properties.isAllowRemotePublish()) {
            throw new IllegalStateException("Remote publishing is disabled by configuration.");
        }
        if (github.getRepository().isBlank() || github.getToken().isBlank()) {
            throw new IllegalStateException("GitHub repository and token must be configured before publishing.");
        }

        ProcessRunner.CommandResult remote = processRunner.run(workspace,
                List.of("git", "remote", "set-url", "origin", "https://github.com/" + github.getRepository() + ".git"));
        if (!remote.succeeded()) {
            throw new IllegalStateException("Unable to configure the sandbox remote.");
        }
        String basicAuth = Base64.getEncoder().encodeToString(("x-access-token:" + github.getToken()).getBytes(StandardCharsets.UTF_8));
        Map<String, String> gitEnvironment = Map.of(
                "GIT_CONFIG_COUNT", "1",
                "GIT_CONFIG_KEY_0", "http.https://github.com/.extraheader",
                "GIT_CONFIG_VALUE_0", "AUTHORIZATION: Basic " + basicAuth
        );
        ProcessRunner.CommandResult push = processRunner.run(workspace, List.of("git", "push", "-u", "origin", branch), gitEnvironment);
        if (!push.succeeded()) {
            throw new IllegalStateException("Sandbox branch push failed: " + push.output());
        }

        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "title", "fix(agent): " + proposal.summary(),
                    "head", branch,
                    "base", github.getBaseBranch(),
                    "draft", true,
                    "body", "## Automated repair proposal\n\n"
                            + "**Root cause:** " + proposal.rootCause() + "\n\n"
                            + "**Test plan:** " + proposal.testPlan() + "\n\n"
                            + "Generated in an isolated workspace. Review before merge."
            ));
            HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.github.com/repos/" + github.getRepository() + "/pulls"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Authorization", "Bearer " + github.getToken())
                    .header("Accept", "application/vnd.github+json")
                    .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("GitHub pull request creation failed with HTTP " + response.statusCode());
            }
            JsonNode responseBody = objectMapper.readTree(response.body());
            return responseBody.path("html_url").asText();
        } catch (Exception exception) {
            throw new IllegalStateException("Sandbox branch was pushed, but the draft pull request could not be created.", exception);
        }
    }
}
