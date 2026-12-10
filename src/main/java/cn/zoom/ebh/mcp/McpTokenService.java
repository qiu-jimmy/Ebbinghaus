package cn.zoom.ebh.mcp;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Pattern;

@Service
public class McpTokenService {
    private static final Pattern TOKEN = Pattern.compile("ebh_mcp_([1-9][0-9]{0,18})\\.([A-Za-z0-9_-]{43})");
    private static final long NO_EXPIRATION = -1L;
    private static final int NONCE_LENGTH = 12;
    private final SecureRandom random = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final String encryptionKey;

    public McpTokenService(JdbcTemplate jdbc,
                           @Value("${ebh.mcp.encryption-key:${EBH_MCP_ENCRYPTION_KEY:}}") String encryptionKey) {
        this.jdbc = jdbc;
        this.encryptionKey = encryptionKey;
    }

    public Credential current(long userId) {
        return jdbc.query("SELECT token_encrypted FROM mcp_credentials WHERE user_id = ?", (rs, rowNum) -> {
            byte[] encrypted = rs.getBytes(1);
            return new Credential(true, encrypted == null ? null : decrypt(userId, encrypted), NO_EXPIRATION);
        }, userId).stream().findFirst().orElse(new Credential(false, null, NO_EXPIRATION));
    }

    @Transactional
    public Credential issue(long userId, boolean regenerate) {
        if (!regenerate) {
            Credential existing = current(userId);
            if (existing.exists()) {
                return existing;
            }
        }
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String value = "ebh_mcp_" + userId + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        byte[] digest = digest(value);
        byte[] encrypted = encrypt(userId, value);
        if (regenerate) {
            jdbc.update("""
                    INSERT INTO mcp_credentials (user_id, token_digest, token_encrypted) VALUES (?, ?, ?)
                    ON DUPLICATE KEY UPDATE token_digest = ?, token_encrypted = ?
                    """, userId, digest, encrypted, digest, encrypted);
            return new Credential(true, value, NO_EXPIRATION);
        }
        jdbc.update("""
                INSERT INTO mcp_credentials (user_id, token_digest, token_encrypted) VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE user_id = mcp_credentials.user_id
                """, userId, digest, encrypted);
        return jdbc.queryForObject("SELECT token_encrypted FROM mcp_credentials WHERE user_id = ? FOR UPDATE",
                (rs, rowNum) -> {
                    byte[] stored = rs.getBytes(1);
                    return new Credential(true, stored == null ? null : decrypt(userId, stored), NO_EXPIRATION);
                }, userId);
    }

    public void revoke(long userId) {
        jdbc.update("DELETE FROM mcp_credentials WHERE user_id = ?", userId);
    }

    public Long authenticate(String authorization) {
        if (authorization == null || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return null;
        }
        String token = authorization.substring(7);
        var match = TOKEN.matcher(token);
        if (!match.matches()) {
            return null;
        }
        long userId;
        try {
            userId = Long.parseLong(match.group(1));
        } catch (NumberFormatException invalidId) {
            return null;
        }
        return jdbc.query("SELECT token_digest FROM mcp_credentials WHERE user_id = ?",
                (rs, rowNum) -> rs.getBytes(1), userId).stream()
                .filter(stored -> MessageDigest.isEqual(stored, digest(token)))
                .findFirst().map(stored -> userId).orElse(null);
    }

    private static byte[] digest(String text) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    private byte[] encrypt(long userId, String value) {
        byte[] nonce = new byte[NONCE_LENGTH];
        random.nextBytes(nonce);
        byte[] ciphertext = crypt(Cipher.ENCRYPT_MODE, userId, nonce, value.getBytes(StandardCharsets.UTF_8));
        return ByteBuffer.allocate(nonce.length + ciphertext.length).put(nonce).put(ciphertext).array();
    }

    private String decrypt(long userId, byte[] encrypted) {
        ByteBuffer input = ByteBuffer.wrap(encrypted);
        byte[] nonce = new byte[NONCE_LENGTH];
        input.get(nonce);
        byte[] ciphertext = new byte[input.remaining()];
        input.get(ciphertext);
        return new String(crypt(Cipher.DECRYPT_MODE, userId, nonce, ciphertext), StandardCharsets.UTF_8);
    }

    private byte[] crypt(int mode, long userId, byte[] nonce, byte[] value) {
        try {
            byte[] key = Base64.getDecoder().decode(encryptionKey);
            if (key.length != 32) {
                throw new IllegalStateException("MCP token encryption requires a 32-byte Base64 key");
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, nonce));
            cipher.updateAAD(Long.toString(userId).getBytes(StandardCharsets.UTF_8));
            return cipher.doFinal(value);
        } catch (GeneralSecurityException | IllegalArgumentException error) {
            throw new IllegalStateException("Unable to read or protect the MCP token", error);
        }
    }

    public record Credential(boolean exists, String token, long expiresIn) {}
}
