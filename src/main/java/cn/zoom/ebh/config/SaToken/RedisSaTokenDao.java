package cn.zoom.ebh.config.SaToken;

import cn.dev33.satoken.dao.SaTokenDao;
import cn.dev33.satoken.session.SaSession;
import cn.dev33.satoken.util.SaFoxUtil;
import jakarta.annotation.Resource;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.io.*;
import java.util.*;
import java.util.concurrent.TimeUnit;

/**
 * 基于 Redis 的 Sa-Token 持久化 DAO
 * 解决服务重启后 JVM 内存 token 丢失导致的 "token 无效" 问题，
 * 配合 timeout=-1 / active-timeout=-1 实现持久永不过期与无限续期。
 */
@Component
@Primary
public class RedisSaTokenDao implements SaTokenDao {

    private static final String OBJ_PREFIX = "satoken:obj:";

    @Resource
    private StringRedisTemplate stringRedisTemplate;

    @Override
    public String get(String key) {
        return stringRedisTemplate.opsForValue().get(key);
    }

    @Override
    public void set(String key, String value, long timeout) {
        if (timeout == 0 || timeout <= SaTokenDao.NOT_VALUE_EXPIRE) {
            return;
        }
        if (timeout == SaTokenDao.NEVER_EXPIRE) {
            stringRedisTemplate.opsForValue().set(key, value);
        } else {
            stringRedisTemplate.opsForValue().set(key, value, timeout, TimeUnit.SECONDS);
        }
    }

    @Override
    public void update(String key, String value) {
        long expire = getTimeout(key);
        if (expire == SaTokenDao.NOT_VALUE_EXPIRE) {
            return;
        }
        this.set(key, value, expire);
    }

    @Override
    public void delete(String key) {
        stringRedisTemplate.delete(key);
    }

    @Override
    public long getTimeout(String key) {
        Long expire = stringRedisTemplate.getExpire(key, TimeUnit.SECONDS);
        return expire == null ? SaTokenDao.NOT_VALUE_EXPIRE : expire;
    }

    @Override
    public void updateTimeout(String key, long timeout) {
        if (timeout == SaTokenDao.NEVER_EXPIRE) {
            long expire = getTimeout(key);
            if (expire != SaTokenDao.NEVER_EXPIRE && expire != SaTokenDao.NOT_VALUE_EXPIRE) {
                stringRedisTemplate.persist(key);
            }
            return;
        }
        stringRedisTemplate.expire(key, timeout, TimeUnit.SECONDS);
    }

    @Override
    public Object getObject(String key) {
        String encoded = stringRedisTemplate.opsForValue().get(OBJ_PREFIX + key);
        if (encoded == null || encoded.isEmpty()) {
            return null;
        }
        try {
            byte[] bytes = Base64.getDecoder().decode(encoded);
            try (ObjectInputStream ois = new ObjectInputStream(new ByteArrayInputStream(bytes))) {
                return ois.readObject();
            }
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void setObject(String key, Object object, long timeout) {
        if (timeout == 0 || timeout <= SaTokenDao.NOT_VALUE_EXPIRE || object == null) {
            return;
        }
        try {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            try (ObjectOutputStream oos = new ObjectOutputStream(baos)) {
                oos.writeObject(object);
            }
            String encoded = Base64.getEncoder().encodeToString(baos.toByteArray());
            if (timeout == SaTokenDao.NEVER_EXPIRE) {
                stringRedisTemplate.opsForValue().set(OBJ_PREFIX + key, encoded);
            } else {
                stringRedisTemplate.opsForValue().set(OBJ_PREFIX + key, encoded, timeout, TimeUnit.SECONDS);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void updateObject(String key, Object object) {
        long expire = getObjectTimeout(key);
        if (expire == SaTokenDao.NOT_VALUE_EXPIRE) {
            return;
        }
        this.setObject(key, object, expire);
    }

    @Override
    public void deleteObject(String key) {
        stringRedisTemplate.delete(OBJ_PREFIX + key);
    }

    @Override
    public long getObjectTimeout(String key) {
        Long expire = stringRedisTemplate.getExpire(OBJ_PREFIX + key, TimeUnit.SECONDS);
        return expire == null ? SaTokenDao.NOT_VALUE_EXPIRE : expire;
    }

    @Override
    public void updateObjectTimeout(String key, long timeout) {
        if (timeout == SaTokenDao.NEVER_EXPIRE) {
            long expire = getObjectTimeout(key);
            if (expire != SaTokenDao.NEVER_EXPIRE && expire != SaTokenDao.NOT_VALUE_EXPIRE) {
                stringRedisTemplate.persist(OBJ_PREFIX + key);
            }
            return;
        }
        stringRedisTemplate.expire(OBJ_PREFIX + key, timeout, TimeUnit.SECONDS);
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> T getObject(String key, Class<T> classType) {
        Object obj = getObject(key);
        if (obj == null) {
            return null;
        }
        return (T) obj;
    }

    @Override
    public SaSession getSession(String sessionId) {
        return getObject(sessionId, SaSession.class);
    }

    @Override
    public void setSession(SaSession session, long timeout) {
        if (session == null) {
            return;
        }
        setObject(session.getId(), session, timeout);
    }

    @Override
    public void updateSession(SaSession session) {
        if (session == null) {
            return;
        }
        updateObject(session.getId(), session);
    }

    @Override
    public void deleteSession(String sessionId) {
        deleteObject(sessionId);
    }

    @Override
    public long getSessionTimeout(String sessionId) {
        return getObjectTimeout(sessionId);
    }

    @Override
    public void updateSessionTimeout(String sessionId, long timeout) {
        updateObjectTimeout(sessionId, timeout);
    }

    @Override
    public List<String> searchData(String prefix, String keyword, int start, int size, boolean sortType) {
        Set<String> keys = stringRedisTemplate.keys(prefix + "*" + keyword + "*");
        List<String> list = keys == null ? new ArrayList<>() : new ArrayList<>(keys);
        return SaFoxUtil.searchList(list, start, size, sortType);
    }
}
