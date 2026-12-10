package cn.zoom.ebh.service;

public interface UploadQuotaService {
    UploadQuota getQuota(long userId);

    /** Returns -1 when charged, or the remaining byte count when rejected. */
    long consume(long userId, long bytes);

    record UploadQuota(String month, long limitBytes, long usedBytes, long remainingBytes) {}
}
