package cn.zoom.ebh.mcp;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@Service
public class McpImportPreviewService {
    static final int MAX_ITEMS = 100;
    static final int MAX_REQUEST_LENGTH = 6 * 1024 * 1024;
    static final int MAX_BASE64_LENGTH = MAX_REQUEST_LENGTH;
    private static final int MAX_TEXT_BYTES = 256 * 1024;
    private static final Duration LIFETIME = Duration.ofMinutes(30);
    private static final RedisScript<Long> REMOVE_IF_MATCHING = RedisScript.of("""
            if redis.call('GET', KEYS[1]) == ARGV[1] then
                return redis.call('DEL', KEYS[1])
            end
            return 0
            """, Long.class);
    private final StringRedisTemplate redis;
    private final ObjectMapper json;

    public McpImportPreviewService(StringRedisTemplate redis, ObjectMapper json) {
        this.redis = redis;
        this.json = json;
    }

    public Preview prepare(long userId, String sourceName, List<Card> items) {
        Preview preview = new Preview(UUID.randomUUID().toString(), sourceName, List.copyOf(items), items.size(),
                "PREVIEW_ONLY", LIFETIME.toSeconds(), null);
        try {
            Preview summary = preview.withoutImageData();
            if (json.writeValueAsString(summary).getBytes(StandardCharsets.UTF_8).length > MAX_TEXT_BYTES) {
                throw new IllegalArgumentException("Preview text and metadata exceed 256 KiB.");
            }
            redis.opsForValue().set(key(userId), json.writeValueAsString(preview), LIFETIME);
            return summary;
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Unable to serialize the MCP preview", e);
        }
    }

    public Preview prepareFile(long userId, String uploadId, String sourceName, List<Card> items) {
        Preview preview = new Preview(uploadId, sourceName, items, items.size(), "PREVIEW_ONLY", LIFETIME.toSeconds(), uploadId);
        try {
            redis.opsForValue().set(key(userId), json.writeValueAsString(preview), LIFETIME);
            return preview;
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Unable to serialize the document preview", e);
        }
    }

    public Preview latest(long userId) {
        return read(redis.opsForValue().get(key(userId)));
    }

    public void acknowledge(long userId, String previewId) {
        String key = key(userId);
        String payload = redis.opsForValue().get(key);
        Preview preview = read(payload);
        if (preview != null && preview.previewId().equals(previewId)) {
            redis.execute(REMOVE_IF_MATCHING, List.of(key), payload);
        }
    }

    private Preview read(String payload) {
        if (payload == null) {
            return null;
        }
        try {
            return json.readValue(payload, Preview.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Unable to read the MCP preview", e);
        }
    }

    private static String key(long userId) {
        return "mcp:import-preview:" + userId;
    }

    public record Module(String type, String content, String mimeType, String data, Long size, Integer mediaIndex,
                         String imagePath) {
        Module(String type, String content, String mimeType, String data, Integer size) {
            this(type, content, mimeType, data, size == null ? null : size.longValue(), null, null);
        }
    }

    public record Card(String title, String content, String hint, List<Module> modules) {}

    public record Preview(String previewId, String sourceName, List<Card> items, int count, String status, long expiresIn,
                          String uploadId) {
        Preview withoutImageData() {
            List<Card> summary = items.stream().map(card -> card.modules() == null ? card : new Card(card.title(),
                    card.content(), card.hint(), card.modules().stream().map(module -> new Module(module.type(),
                    module.content(), module.mimeType(), null, module.size(), module.mediaIndex(), module.imagePath())).toList())).toList();
            return new Preview(previewId, sourceName, summary, count, status, expiresIn, uploadId);
        }
    }
}
