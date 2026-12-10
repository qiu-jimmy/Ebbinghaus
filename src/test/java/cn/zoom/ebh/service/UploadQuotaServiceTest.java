package cn.zoom.ebh.service;

import cn.zoom.ebh.service.impl.UploadQuotaServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.script.RedisScript;

import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UploadQuotaServiceTest {
    private static final long LIMIT = 10_737_418_240L;
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final UploadQuotaService service = new UploadQuotaServiceImpl(redis);

    @Test
    void usesMonthlyUserKeyAndReadsRemainingBytes() {
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> values = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(values);
        when(values.get(key(5))).thenReturn("126228");
        assertEquals(LIMIT - 126228, service.getQuota(5).remainingBytes());
        assertEquals(126228, service.getQuota(5).usedBytes());
        assertEquals(LIMIT, service.getQuota(6).remainingBytes());
        assertEquals(key(5).split(":")[3], service.getQuota(5).month());
    }

    @Test
    void delegatesToOneAtomicScriptWithLimitByteCountAnd35DayTtl() {
        when(redis.execute(any(RedisScript.class), eq(List.of(key(12))),
                eq(Long.toString(LIMIT)), eq("126228"), eq("3024000"))).thenAnswer(invocation -> {
            RedisScript<?> script = invocation.getArgument(0);
            String lua = script.getScriptAsString();
            assertTrue(lua.indexOf("> remaining then return") < lua.indexOf("INCRBY"));
            assertTrue(lua.contains("if redis.call('TTL', KEYS[1]) < 0"));
            return -1L;
        });
        when(redis.execute(any(RedisScript.class), eq(List.of(key(12))),
                eq(Long.toString(LIMIT)), eq(Long.toString(LIMIT)), eq("3024000"))).thenReturn(4L);
        assertEquals(-1, service.consume(12, 126228));
        assertEquals(4, service.consume(12, LIMIT));
        assertThrows(IllegalArgumentException.class, () -> service.consume(12, 0));
    }

    private String key(long userId) {
        String month = YearMonth.now(ZoneId.of("Asia/Shanghai")).format(DateTimeFormatter.ofPattern("yyyyMM"));
        return "upload:quota:monthly:" + month + ":" + userId;
    }
}
