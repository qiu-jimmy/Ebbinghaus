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
}
