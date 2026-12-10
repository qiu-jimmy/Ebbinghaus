package cn.zoom.ebh.service.impl;

import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.service.UploadQuotaService;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;

@Service
public class UploadQuotaServiceImpl implements UploadQuotaService {
    private static final long LIMIT_BYTES = 10L * 1024 * 1024 * 1024;
    private static final ZoneId QUOTA_ZONE = ZoneId.of("Asia/Shanghai");
    private static final DateTimeFormatter KEY_MONTH = DateTimeFormatter.ofPattern("yyyyMM");
    private static final long TTL_SECONDS = 35L * 24 * 60 * 60;

    private static final DefaultRedisScript<Long> CHARGE = new DefaultRedisScript<>("""
            local used = tonumber(redis.call('GET', KEYS[1]) or '0')
            local remaining = math.max(0, tonumber(ARGV[1]) - used)
            if tonumber(ARGV[2]) > remaining then return remaining end
            redis.call('INCRBY', KEYS[1], ARGV[2])
            if redis.call('TTL', KEYS[1]) < 0 then
                redis.call('EXPIRE', KEYS[1], ARGV[3])
            end
            return -1
            """, Long.class);

    private final StringRedisTemplate redis;

    public UploadQuotaServiceImpl(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public UploadQuota getQuota(long userId) {
        YearMonth month = YearMonth.now(QUOTA_ZONE);
        String value = redis.opsForValue().get(key(month, userId));
        long used = value == null ? 0 : Long.parseLong(value);
        return new UploadQuota(month.format(KEY_MONTH), LIMIT_BYTES, used, Math.max(0, LIMIT_BYTES - used));
    }

    @Override
    public long consume(long userId, long bytes) {
        if (bytes <= 0) {
            throw new IllegalArgumentException("Upload byte count must be positive");
        }
        return Objects.requireNonNull(redis.execute(CHARGE, List.of(key(YearMonth.now(QUOTA_ZONE), userId)),
                Long.toString(LIMIT_BYTES), Long.toString(bytes), Long.toString(TTL_SECONDS)));
    }

    private String key(YearMonth month, long userId) {
        return RedisConstants.UPLOAD_QUOTA_KEY_PREFIX + month.format(KEY_MONTH) + ":" + userId;
    }
}

