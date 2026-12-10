package cn.zoom.ebh.mcp;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class McpImportPreviewServiceTest {
    @Test
    @SuppressWarnings("unchecked")
    void acceptsWholeTextBatchLargerThanOldLimitAndWritesOnlyTemporaryPreview() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> values = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(values);
        var service = new McpImportPreviewService(redis, new ObjectMapper());

        var draft = service.prepare(42, "fixture.docx", cards(48, 800));

        assertEquals("PREVIEW_ONLY", draft.status());
        assertEquals(48, draft.count());
        assertEquals(1800L, draft.expiresIn());
        var payload = ArgumentCaptor.forClass(String.class);
        verify(values).set(eq("mcp:import-preview:42"), payload.capture(), eq(Duration.ofMinutes(30)));
        int bytes = payload.getValue().getBytes(StandardCharsets.UTF_8).length;
        assertTrue(bytes > 64 * 1024 && bytes <= 256 * 1024);
        verifyNoMoreInteractions(values);
    }

    @Test
    void rejectsOversizedNewPreviewWithoutOverwritingExistingDraft() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        var service = new McpImportPreviewService(redis, new ObjectMapper());

        var error = assertThrows(IllegalArgumentException.class,
                () -> service.prepare(42, "oversized.docx", cards(100, 1000)));

        assertTrue(error.getMessage().contains("256 KiB"));
        verifyNoInteractions(redis);
    }

    private static List<McpImportPreviewService.Card> cards(int count, int bodyLength) {
        String body = "\u6d4b".repeat(bodyLength);
        return IntStream.rangeClosed(1, count)
                .mapToObj(i -> new McpImportPreviewService.Card("Card " + i, body, "", null))
                .toList();
    }
}
