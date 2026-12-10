package cn.zoom.ebh.controller;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.EbbinghausApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.FileSystemResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestTemplate;

import jakarta.annotation.Resource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ThreadLocalRandom;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.*;

@EnabledIfSystemProperty(named = "ebh.preview.integration", matches = "true")
@SpringBootTest(classes = EbbinghausApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "spring.data.redis.host=127.0.0.1",
                "spring.data.redis.database=15", "sa-token.is-log=false"})
class MemoryItemPreviewIntegrationTest {
    private static final long LIMIT = 10_737_418_240L;
    private static final String IMAGE = "docx://word/media/image1.png";

    @LocalServerPort
    int port;
    @Resource
    StringRedisTemplate redis;
    @Resource
    JdbcTemplate jdbc;
    @Resource
    ObjectMapper json;
    @TempDir
    Path folder;

    private final RestTemplate http = new RestTemplate();

    @Test
    void verifiesRealHttpAuthenticationImportQuotaConcurrencyAndNoDatabaseWrites() throws Exception {
        Path sample = Path.of(System.getProperty("ebh.sampleDocx",
                "C:/Users/28190/Documents/Codex/2026-11-07/new-chat/reference/LangChain_Interview_New_Format_Optimized(1).docx"));
        assertTrue(Files.isRegularFile(sample), "Set -Debh.sampleDocx to the LangChain fixture");
        Path large = createLargeFixture(sample);
        Path invalid = Files.writeString(folder.resolve("invalid.docx"), "not a ZIP");
        long firstUser = ThreadLocalRandom.current().nextLong(1_000_000_000L, 9_000_000_000L);
        long secondUser = firstUser + 1;
        long records = rowCount("memory_items");
        long links = rowCount("memory_categories_items");
        Set<Path> beforeTemp = previewTempFiles();
        assertEquals(401, getQuota(null).path("code").asInt());

        String firstToken = StpUtil.getStpLogic().createLoginSession(firstUser);
        String secondToken = StpUtil.getStpLogic().createLoginSession(secondUser);
        Set<String> quotaKeys = new HashSet<>();
        try {
            JsonNode initial = getQuota(firstToken).path("data");
            String month = initial.path("month").asText();
            assertTrue(month.matches("\\d{6}"));
            String firstKey = "upload:quota:monthly:" + month + ":" + firstUser;
            String secondKey = "upload:quota:monthly:" + month + ":" + secondUser;
            assertFalse(Boolean.TRUE.equals(redis.hasKey(firstKey)));
            assertFalse(Boolean.TRUE.equals(redis.hasKey(secondKey)));
            quotaKeys.addAll(List.of(firstKey, secondKey));

            JsonNode normal = upload(firstToken, large);
            assertEquals(1, normal.path("code").asInt());
            List<JsonNode> items = new ArrayList<>();
            normal.path("data").forEach(items::add);
            long imageCount = items.stream().flatMap(item -> Arrays.stream(item.path("content").asText().split("/!&")))
                    .filter(IMAGE::equals).count();
            assertEquals(6, imageCount);
            assertEquals(Files.size(large), getQuota(firstToken).path("data").path("usedBytes").asLong());
            long ttl = redis.getExpire(firstKey);
            assertTrue(ttl <= Duration.ofDays(35).toSeconds() && ttl >= Duration.ofDays(35).toSeconds() - 60);
            assertEquals("PARSE_FAILED", upload(firstToken, invalid).path("data").path("bizCode").asText());

            redis.opsForValue().set(firstKey, Long.toString(LIMIT - Files.size(sample)), Duration.ofDays(35));
            CompletableFuture<JsonNode> uploadA = CompletableFuture.supplyAsync(() -> upload(firstToken, sample));
            CompletableFuture<JsonNode> uploadB = CompletableFuture.supplyAsync(() -> upload(firstToken, sample));
            List<JsonNode> concurrent = List.of(uploadA.join(), uploadB.join());
            assertEquals(1, concurrent.stream().filter(body -> body.path("code").asInt() == 1).count());
            assertEquals(1, concurrent.stream().filter(body ->
                    "MONTHLY_QUOTA_EXCEEDED".equals(body.path("data").path("bizCode").asText())).count());
            assertEquals(LIMIT, getQuota(firstToken).path("data").path("usedBytes").asLong());
            assertEquals(LIMIT, getQuota(secondToken).path("data").path("remainingBytes").asLong());
            assertEquals(1, upload(secondToken, sample).path("code").asInt());
            assertEquals(Files.size(sample), getQuota(secondToken).path("data").path("usedBytes").asLong());

            assertEquals(records, rowCount("memory_items"));
            assertEquals(links, rowCount("memory_categories_items"));
            assertEquals(beforeTemp, previewTempFiles());
            System.out.println("Verified authenticated HTTP, 6 placeholders, >10 MiB upload, Redis TTL and concurrency, and zero MySQL writes.");
        } finally {
            if (!quotaKeys.isEmpty()) redis.delete(quotaKeys);
            StpUtil.getStpLogic().logoutByTokenValue(firstToken);
            StpUtil.getStpLogic().logoutByTokenValue(secondToken);
        }
    }

    private JsonNode getQuota(String token) throws Exception {
        return body(http.exchange(url("/memoryItems/upload-quota"), HttpMethod.GET,
                new HttpEntity<>(headers(token)), String.class));
    }

    private JsonNode upload(String token, Path file) {
        HttpHeaders headers = headers(token);
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        var multipart = new LinkedMultiValueMap<String, Object>();
        multipart.add("file", new FileSystemResource(file));
        try {
            return body(http.postForEntity(url("/memoryItems/memory/import-docx"),
                    new HttpEntity<>(multipart, headers), String.class));
        } catch (Exception e) {
            throw new IllegalStateException("DOCX HTTP request failed", e);
        }
    }

    private JsonNode body(ResponseEntity<String> response) throws Exception {
        assertEquals(HttpStatus.OK, response.getStatusCode());
        return json.readTree(response.getBody());
    }

    private HttpHeaders headers(String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.set("satoken", token);
        return headers;
    }

    private String url(String path) {
        return "http://127.0.0.1:" + port + path;
    }

    private long rowCount(String table) {
        return Objects.requireNonNull(jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class));
    }

    private Set<Path> previewTempFiles() throws Exception {
        try (var files = Files.list(Path.of(System.getProperty("java.io.tmpdir")))) {
            return new HashSet<>(files.filter(path -> path.getFileName().toString().startsWith("ebh-docx-")).toList());
        }
    }

    private Path createLargeFixture(Path sample) throws Exception {
        Path large = folder.resolve("over-10-mib.docx");
        try (var source = new ZipInputStream(Files.newInputStream(sample));
             var target = new ZipOutputStream(Files.newOutputStream(large))) {
            for (ZipEntry entry; (entry = source.getNextEntry()) != null; ) {
                target.putNextEntry(new ZipEntry(entry.getName()));
                source.transferTo(target);
                target.closeEntry();
            }
            byte[] padding = new byte[11 * 1024 * 1024];
            CRC32 crc = new CRC32();
            crc.update(padding);
            ZipEntry unusedMedia = new ZipEntry("word/media/unreferenced-padding.png");
            unusedMedia.setMethod(ZipEntry.STORED);
            unusedMedia.setSize(padding.length);
            unusedMedia.setCrc(crc.getValue());
            target.putNextEntry(unusedMedia);
            target.write(padding);
            target.closeEntry();
        }
        return large;
    }
}
