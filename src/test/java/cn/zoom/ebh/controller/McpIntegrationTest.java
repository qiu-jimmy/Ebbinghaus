package cn.zoom.ebh.controller;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.EbbinghausApplication;
import cn.zoom.ebh.service.UploadQuotaService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.Resource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.URI;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import java.util.List;
import java.util.Base64;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "EBH_MCP_TEST_DB", matches = "jdbc:mysql://(?:127\\.0\\.0\\.1|localhost):\\d+/ebh_mcp_test_[a-z0-9]+(?:\\?.*)?")
@SpringBootTest(classes = EbbinghausApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "spring.data.redis.host=127.0.0.1", "spring.data.redis.database=15",
                "spring.ai.chat.memory.repository.jdbc.initialize-schema=never", "sa-token.is-log=false",
                "logging.file.name=target/mcp-integration.log", "logging.level.cn.zoom.ebh.mapper=INFO",
                "ebh.alioss.access-key-id=mcp-test", "ebh.alioss.access-key-secret=mcp-test"})
class McpIntegrationTest {
    @DynamicPropertySource
    static void testDatabase(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", () -> System.getenv("EBH_MCP_TEST_DB"));
        properties.add("ebh.mcp.encryption-key", () -> Base64.getEncoder().encodeToString(new byte[32]));
        if (System.getenv("EBH_MCP_UI_FIXTURE") != null) {
            properties.add("server.port", () -> 8090);
        }
    }

    @LocalServerPort
    int port;
    @Resource
    JdbcTemplate jdbc;
    @Resource
    ObjectMapper json;
    @Resource
    StringRedisTemplate redis;
    @Resource
    UploadQuotaService quota;
    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void verifiesToolsProgressIsolationAndCredentialLifecycle() throws Exception {
        long first = account();
        long second = account();
        String firstSession = StpUtil.getStpLogic().createLoginSession(first);
        String secondSession = StpUtil.getStpLogic().createLoginSession(second);
        try {
            assertEquals(401, rpc(null, "tools/list", Map.of()).statusCode());
            String token = issue(firstSession);
            assertEquals(token, issue(firstSession));
            assertEquals(token, currentCredential(firstSession).path("token").asText());
            assertEquals(32, jdbc.queryForObject(
                    "SELECT OCTET_LENGTH(token_digest) FROM mcp_credentials WHERE user_id = ?", Integer.class, first));
            String otherToken = issue(secondSession);
            assertEquals(403, http.send(HttpRequest.newBuilder(URI.create(url("/mcp")))
                    .header("Origin", "https://example.invalid").GET().build(), HttpResponse.BodyHandlers.ofString()).statusCode());
            assertEquals(405, http.send(HttpRequest.newBuilder(URI.create(url("/mcp"))).GET().build(),
                    HttpResponse.BodyHandlers.ofString()).statusCode());
            assertEquals("2025-11-25", json.readTree(rpc(token, "initialize", Map.of("protocolVersion", "2025-11-25"))
                    .body()).at("/result/protocolVersion").asText());
            assertEquals(7, json.readTree(rpc(token, "tools/list", Map.of()).body()).at("/result/tools").size());
            String category = tool(token, "add_category", Map.of("name", "复习测试"), false).path("categoryId").asText();
            JsonNode empty = tool(token, "get_category_progress", Map.of("categoryId", category), false);
            assertEquals(0, empty.at("/today/total").asInt());
            assertTrue(empty.at("/today/percentage").isNull());
            String item = tool(token, "add_memory_item", Map.of("categoryName", "复习测试", "title", "中文标题",
                    "content", "第一条"), false).path("memoryItemId").asText();
            String legacyItem = tool(token, "add_memory_item", Map.of("categoryId", category, "title", "完成条目",
                    "content", "第二条"), false).path("memoryItemId").asText();
            jdbc.update("UPDATE ebbinghaus_plans SET current_stage = total_stages WHERE memory_item_id = ?", legacyItem);
            jdbc.update("UPDATE daily_review_plans SET is_completed = 1 WHERE memory_item_id = ?", legacyItem);
            String scheduledLater = tool(token, "add_memory_item", Map.of("categoryId", category, "title", "其他到期条目",
                    "content", "第三条", "reviewToday", false), false).path("memoryItemId").asText();
            jdbc.update("UPDATE ebbinghaus_plans SET current_stage = 0 WHERE memory_item_id = ?", scheduledLater);

            JsonNode page = tool(token, "get_today_reviews", Map.of("limit", 1), false);
            assertEquals(item, page.at("/items/0/memoryItemId").asText());
            assertEquals("中文标题", page.at("/items/0/title").asText());
            assertEquals(1, page.path("nextOffset").asInt());
            assertEquals(scheduledLater, tool(token, "get_today_reviews", Map.of("offset", 1), false)
                    .at("/items/0/memoryItemId").asText());
            JsonNode progress = tool(token, "get_category_progress", Map.of("categoryId", category), false);
            assertEquals(1, progress.at("/today/completed").asInt());
            assertEquals(3, progress.at("/today/total").asInt());
            assertEquals(1, progress.at("/cycle/completed").asInt());
            assertEquals(3, progress.at("/cycle/total").asInt());
            assertEquals(33.33, progress.at("/cycle/percentage").asDouble(), 0.0001);
            assertEquals(0, tool(otherToken, "get_today_reviews", Map.of(), false).path("items").size());
            tool(otherToken, "get_category_progress", Map.of("categoryId", category), true);
            tool(otherToken, "add_memory_item", Map.of("categoryId", category, "title", "x", "content", "x"), true);
            tool(otherToken, "delete_category", Map.of("categoryId", category), true);
            tool(otherToken, "delete_memory_item", Map.of("memoryItemId", item), true);
            assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM memory_items WHERE id = ?", Integer.class, item));
            tool(token, "delete_category", Map.of("categoryId", category), true);
            tool(token, "delete_memory_item", Map.of("memoryItemId", item), false);
            tool(token, "delete_memory_item", Map.of("memoryItemId", legacyItem), false);
            tool(token, "delete_memory_item", Map.of("memoryItemId", scheduledLater), false);
            assertEquals(0, tool(token, "get_today_reviews", Map.of(), false).path("items").size());
            tool(token, "delete_category", Map.of("categoryId", category), false);

            String rotated = issue(firstSession, true);
            assertEquals(rotated, currentCredential(firstSession).path("token").asText());
            assertEquals(401, rpc(token, "tools/list", Map.of()).statusCode());
            assertEquals(200, rpc(rotated, "tools/list", Map.of()).statusCode());
            revoke(firstSession);
            assertEquals(401, rpc(rotated, "tools/list", Map.of()).statusCode());
            assertFalse(currentCredential(firstSession).path("exists").asBoolean());
        } finally {
            cleanup(first, firstSession);
            cleanup(second, secondSession);
        }
    }

    @Test
    void previewsAnEntireBatchWithoutWritingCardsOrLeakingBetweenAccounts() throws Exception {
        long owner = account();
        long other = account();
        String ownerSession = StpUtil.getStpLogic().createLoginSession(owner);
        String otherSession = StpUtil.getStpLogic().createLoginSession(other);
        try {
            String token = issue(ownerSession);
            String png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aOPsAAAAASUVORK5CYII=";
            var image = Map.of("type", "image", "mimeType", "image/png", "data", png);
            var cards = List.of(Map.of("title", "问题一", "modules", List.of(Map.of("type", "text", "content", "答案一"),
                            image, Map.of("type", "text", "content", "图后文字"))),
                    Map.of("title", "问题二", "content", "答案二", "hint", "提示"));
            JsonNode draft = tool(token, "preview_batch_import", Map.of("sourceName", "非模板.xlsx", "items", cards), false);
            assertEquals("PREVIEW_ONLY", draft.path("status").asText());
            assertEquals(2, draft.path("count").asInt());
            assertEquals("答案二", draft.at("/items/1/content").asText());
            var ownResponse = fetchPreview(ownerSession);
            assertEquals(200, ownResponse.statusCode());
            assertTrue(draft.at("/items/0/modules/1/data").isNull());
            JsonNode downloaded = json.readTree(ownResponse.body());
            assertEquals(draft.path("previewId"), downloaded.path("previewId"));
            assertEquals(png, downloaded.at("/items/0/modules/1/data").asText());
            assertEquals("图后文字", downloaded.at("/items/0/modules/2/content").asText());
            assertEquals(204, fetchPreview(ownerSession, draft.path("previewId").asText()).statusCode());
            assertEquals(200, fetchPreview(ownerSession, "an-older-preview").statusCode());
            assertEquals(204, fetchPreview(otherSession).statusCode());
            var mcpCredentialResponse = fetchPreview(token);
            assertFalse(json.readTree(mcpCredentialResponse.body()).has("previewId"));
            tool(token, "preview_batch_import", Map.of("sourceName", "bad.docx", "items", List.of(Map.of("title", "错误图片",
                    "modules", List.of(Map.of("type", "image", "mimeType", "image/png", "data", "AAAA"))))), true);
            assertEquals(draft.path("previewId"), json.readTree(fetchPreview(ownerSession).body()).path("previewId"));
            String id = draft.path("previewId").asText();
            assertEquals(204, acknowledgePreview(otherSession, id).statusCode());
            assertEquals(200, fetchPreview(ownerSession).statusCode());
            JsonNode latest = tool(token, "preview_batch_import", Map.of("sourceName", "新草稿.docx", "items", cards), false);
            assertEquals(204, acknowledgePreview(ownerSession, id).statusCode());
            assertEquals(latest.path("previewId"), json.readTree(fetchPreview(ownerSession).body()).path("previewId"));
            assertEquals(204, acknowledgePreview(ownerSession, latest.path("previewId").asText()).statusCode());
            assertEquals(204, fetchPreview(ownerSession).statusCode());
            assertFalse(Boolean.TRUE.equals(redis.hasKey("mcp:import-preview:" + owner)));
            assertEquals(0, countMemoryItems(owner));
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM memory_categories WHERE user_id = ?", Integer.class, owner));
        } finally {
            cleanup(owner, ownerSession);
            cleanup(other, otherSession);
        }
    }

    @Test
    void filePreviewUsesTheSharedQuotaAndStreamsPicturesAboveTheOldLimits() throws Exception {
        long owner = account();
        long other = account();
        String ownerSession = StpUtil.getStpLogic().createLoginSession(owner);
        String otherSession = StpUtil.getStpLogic().createLoginSession(other);
        try {
            String token = issue(ownerSession);
            String otherToken = issue(otherSession);
            var raster = new java.awt.image.BufferedImage(1400, 1400, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var random = new Random(1);
            int[] pixels = random.ints(1400L * 1400).toArray();
            raster.setRGB(0, 0, 1400, 1400, pixels, 0, 1400);
            var encodedImage = new ByteArrayOutputStream();
            assertTrue(javax.imageio.ImageIO.write(raster, "png", encodedImage));
            byte[] image = encodedImage.toByteArray();
            assertTrue(image.length > 5 * 1024 * 1024);
            var bytes = new ByteArrayOutputStream();
            try (var document = new org.apache.poi.xwpf.usermodel.XWPFDocument()) {
                var run = document.createParagraph().createRun();
                run.setText("Card body");
                run.addPicture(new ByteArrayInputStream(image), org.apache.poi.xwpf.usermodel.Document.PICTURE_TYPE_PNG,
                        "large.png", 914400, 914400);
                document.write(bytes);
            }
            long used = quota.getQuota(owner).usedBytes();
            String boundary = "ebh-" + UUID.randomUUID();
            HttpRequest.BodyPublisher multipart = HttpRequest.BodyPublishers.concat(
                    HttpRequest.BodyPublishers.ofString("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"notes.docx\"\r\n"
                            + "Content-Type: application/octet-stream\r\n\r\n"),
                    HttpRequest.BodyPublishers.ofByteArray(bytes.toByteArray()),
                    HttpRequest.BodyPublishers.ofString("\r\n--" + boundary + "--\r\n"));
            assertEquals(401, http.send(HttpRequest.newBuilder(URI.create(url("/mcp/import-file")))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.noBody()).build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode());
            var uploaded = http.send(HttpRequest.newBuilder(URI.create(url("/mcp/import-file")))
                    .header("Authorization", "Bearer " + token)
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary).POST(multipart).build(),
                    HttpResponse.BodyHandlers.ofString());
            assertEquals(200, uploaded.statusCode(), uploaded.body());
            String id = json.readTree(uploaded.body()).path("uploadId").asText();
            try {
                assertEquals(bytes.size(), quota.getQuota(owner).usedBytes() - used);
                tool(otherToken, "preview_batch_import", Map.of("uploadId", id), true);
                if (System.getenv("EBH_CODEX_BIN") != null) {
                    runCodex(token, id, "mcp-codex-file-smoke.log");
                } else {
                    assertEquals("PREVIEW_ONLY", tool(token, "preview_batch_import", Map.of("uploadId", id), false)
                            .path("status").asText());
                }
                JsonNode manifest = json.readTree(fetchPreview(ownerSession).body());
                assertEquals(id, manifest.path("uploadId").asText());
                String mediaPath = url("/user/mcp-import-preview/media/" + id + "/0");
                assertEquals(404, http.send(HttpRequest.newBuilder(URI.create(mediaPath))
                        .header(StpUtil.getTokenName(), otherSession).GET().build(), HttpResponse.BodyHandlers.discarding()).statusCode());
                var download = http.send(HttpRequest.newBuilder(URI.create(mediaPath))
                        .header(StpUtil.getTokenName(), ownerSession).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
                assertEquals(200, download.statusCode());
                assertArrayEquals(image, download.body());
                assertEquals(bytes.size(), quota.getQuota(owner).usedBytes() - used);
                assertEquals(0, countMemoryItems(owner));
            } finally {
                assertEquals(204, acknowledgePreview(ownerSession, id).statusCode());
                assertEquals(204, fetchPreview(ownerSession).statusCode());
                assertEquals(404, http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-import-preview/media/" + id + "/0")))
                        .header(StpUtil.getTokenName(), ownerSession).GET().build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            }
        } finally {
            cleanup(owner, ownerSession);
            cleanup(other, otherSession);
        }
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "EBH_MCP_UI_FIXTURE", matches = ".+")
    void exposesAnIsolatedAccountForWeChatDevToolsAcceptance() throws Exception {
        Path fixture = Path.of(System.getenv("EBH_MCP_UI_FIXTURE"));
        Path done = fixture.resolveSibling("mcp-ui.done");
        long user = account();
        String session = StpUtil.getStpLogic().createLoginSession(user);
        try {
            Files.deleteIfExists(done);
            Files.writeString(fixture, json.writeValueAsString(Map.of("userId", user, "session", session,
                    "token", issue(session), "url", url("/mcp"))));
            long deadline = System.nanoTime() + TimeUnit.MINUTES.toNanos(8);
            while (!Files.exists(done) && System.nanoTime() < deadline) {
                Thread.sleep(1000);
            }
            assertTrue(Files.exists(done), "WeChat DevTools acceptance did not finish");
            var response = fetchPreview(session);
            assertEquals(204, response.statusCode(), "The simulator must acknowledge the locally saved draft");
            assertEquals(0, countMemoryItems(user));
        } finally {
            Files.deleteIfExists(fixture);
            Files.deleteIfExists(done);
            cleanup(user, session);
        }
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "EBH_CODEX_BIN", matches = ".+")
    void verifiesAllSevenToolsThroughRealCodexClient() throws Exception {
        long user = account();
        String session = StpUtil.getStpLogic().createLoginSession(user);
        try {
            runCodex(issue(session), null, "mcp-codex-smoke.log");
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM memory_categories WHERE user_id = ?",
                    Integer.class, user));
        } finally {
            cleanup(user, session);
        }
    }

    private void runCodex(String token, String uploadId, String logName) throws Exception {
        Path trace = Path.of("target", logName);
        ProcessBuilder builder = new ProcessBuilder("python", "src/test/scripts/mcp_codex_smoke.py", url("/mcp"));
        builder.environment().put("EBH_MCP_SMOKE_TOKEN", token);
        if (uploadId != null) builder.environment().put("EBH_MCP_SMOKE_UPLOAD_ID", uploadId);
        Process codex = builder.redirectErrorStream(true).redirectOutput(trace.toFile()).start();
        try {
            assertTrue(codex.waitFor(120, TimeUnit.SECONDS), "Codex client timed out");
            String output = Files.readString(trace);
            assertEquals(0, codex.exitValue(), output);
            System.out.print(output);
        } finally {
            codex.destroyForcibly();
        }
    }

    private long account() {
        String openId = "mcp-test-" + UUID.randomUUID();
        jdbc.update("INSERT INTO users (openid, nickname) VALUES (?, 'MCP test')", openId);
        long id = jdbc.queryForObject("SELECT id FROM users WHERE openid = ?", Long.class, openId);
        jdbc.update("INSERT INTO memory_curves (user_id, name, interval_time, total_stages) VALUES (?, 'test', '1,2', 2)", id);
        return id;
    }

    private String issue(String session) throws Exception {
        return issue(session, false);
    }

    private String issue(String session, boolean regenerate) throws Exception {
        var response = http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-token")))
                .header(StpUtil.getTokenName(), session)
                .method(regenerate ? "PUT" : "POST", HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        JsonNode body = json.readTree(response.body());
        assertEquals(200, response.statusCode());
        assertTrue(body.path("token").asText().startsWith("ebh_mcp_"), "MCP credential not returned");
        assertEquals(-1L, body.path("expiresIn").asLong());
        assertEquals("no-store", response.headers().firstValue("Cache-Control").orElse(""));
        return body.path("token").asText();
    }

    private JsonNode currentCredential(String session) throws Exception {
        var response = http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-token")))
                .header(StpUtil.getTokenName(), session).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        assertEquals("no-store", response.headers().firstValue("Cache-Control").orElse(""));
        return json.readTree(response.body());
    }

    private void revoke(String session) throws Exception {
        assertEquals(204, http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-token")))
                .header(StpUtil.getTokenName(), session).DELETE().build(), HttpResponse.BodyHandlers.ofString()).statusCode());
    }

    private void cleanup(long user, String session) throws Exception {
        try {
            revoke(session);
        } finally {
            redis.delete("mcp:import-preview:" + user);
            StpUtil.getStpLogic().logoutByTokenValue(session);
            jdbc.update("DELETE FROM users WHERE id = ?", user);
        }
    }

    private int countMemoryItems(long user) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM memory_items WHERE user_id = ?", Integer.class, user);
    }

    private HttpResponse<String> fetchPreview(String session) throws Exception {
        return fetchPreview(session, null);
    }

    private HttpResponse<String> acknowledgePreview(String session, String previewId) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-import-preview/received?previewId=" + previewId)))
                .header(StpUtil.getTokenName(), session).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> fetchPreview(String session, String afterPreviewId) throws Exception {
        String query = afterPreviewId == null ? "" : "?afterPreviewId=" + afterPreviewId;
        return http.send(HttpRequest.newBuilder(URI.create(url("/user/mcp-import-preview" + query)))
                .header(StpUtil.getTokenName(), session).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private JsonNode tool(String token, String name, Map<String, Object> args, boolean error) throws Exception {
        var response = rpc(token, "tools/call", Map.of("name", name, "arguments", args));
        assertEquals(200, response.statusCode());
        JsonNode body = json.readTree(response.body());
        JsonNode result = body.path("result");
        assertTrue(result.isObject(), () -> name + " failed: " + body);
        assertEquals(error, result.path("isError").asBoolean(), () -> name + ": " + result);
        return result.path("structuredContent");
    }

    private HttpResponse<String> rpc(String token, String method, Map<String, Object> params) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(url("/mcp")))
                .timeout(Duration.ofSeconds(15)).header("Content-Type", "application/json")
                .header("Accept", "application/json, text/event-stream");
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        return http.send(request.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(
                Map.of("id", 1, "jsonrpc", "2.0", "method", method, "params", params)))).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private String url(String path) {
        return "http://127.0.0.1:" + port + path;
    }
}
