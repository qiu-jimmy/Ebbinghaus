package cn.zoom.ebh.constant;

/**
 * @param
 * @return
 * @Date: 2025-10-16-14:31
 */
public class RedisConstants {
    // 私有构造函数，防止实例化
    private RedisConstants() {};

    // 用户信息缓存键
    public static final String USER_INFO_KEY = "user:info:";
    // 用户统计缓存键
    public static final String USER_STATS_KEY = "user:stats:";
    // 用户每日数据缓存键
    public static final String USER_DAILY_KEY = "user:daily:";
    // 用户分类每日复习数和分类收藏数缓存键
    public static final String USER_CATEGORY_KEY = "user:category:";
    // 今天学习时长
    public static final String STUDY_TIME = "user:studyTime:";
    // 今天记忆数
    public static final String MEMORY_NUM = "user:memory:num";

    public static final String UPLOAD_QUOTA_KEY_PREFIX = "upload:quota:monthly:";
}
