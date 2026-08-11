package cn.zoom.ebh.vo;

import lombok.Data;

import java.util.Date;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料 
 * @description: 深度规则 返回vo
 * 作用：用于API限流系统中的深度规则配置，支持在特定时间窗口内进行更精细的限流控制
 * 与普通规则的区别：深度规则可以在一天中的特定时间段（如9:00-18:00）内生效，并且可以设置多个时间窗口规则
 * @author: 阿星不是程序员
 **/
@Data
public class DepthRuleVo {
    
    /**
     * 深度规则唯一标识ID
     * 作用：用于唯一标识一条深度规则记录
     * 用途：数据库主键，用于查询、更新、删除操作
     */
    private String id;
    
    /**
     * 开始时间窗口（字符串格式）
     * 作用：定义深度规则生效的开始时间点
     * 格式：HH:mm，例如 "09:00" 表示早上9点
     * 用途：在 getTimeWindowTimestamp() 方法中会转换为当天的时间戳，用于判断当前时间是否在规则生效窗口内
     * 示例：如果设置为 "09:00"，则规则只在每天9点之后生效
     */
    private String startTimeWindow;
    
    /**
     * 开始时间窗口的时间戳（毫秒）
     * 作用：将 startTimeWindow 转换为当天的时间戳，用于快速比较当前时间是否在时间窗口内
     * 计算方式：当天日期 + startTimeWindow 的时间 = 时间戳
     * 用途：在 Lua 脚本中用于判断 currentTime > startTimeWindowTimestamp，决定是否应用该深度规则
     * 注意：这个字段通常在 sortStartTimeWindow() 方法中动态计算并设置
     */
    private long startTimeWindowTimestamp;
    
    /**
     * 结束时间窗口（字符串格式）
     * 作用：定义深度规则生效的结束时间点
     * 格式：HH:mm，例如 "18:00" 表示晚上6点
     * 用途：与 startTimeWindow 配合，定义规则生效的时间段
     * 示例：如果 startTimeWindow="09:00", endTimeWindow="18:00"，则规则只在每天9点到18点之间生效
     */
    private String endTimeWindow;
    
    /**
     * 结束时间窗口的时间戳（毫秒）
     * 作用：将 endTimeWindow 转换为当天的时间戳，用于快速比较当前时间是否在时间窗口内
     * 计算方式：当天日期 + endTimeWindow 的时间 = 时间戳
     * 用途：在 Lua 脚本中用于判断 currentTime < endTimeWindowTimestamp，决定是否应用该深度规则
     * 注意：这个字段通常在 sortStartTimeWindow() 方法中动态计算并设置
     */
    private long endTimeWindowTimestamp;
    
    /**
     * 统计时间（数值）
     * 作用：在时间窗口内，统计多少时间范围内的请求次数
     * 单位：由 statTimeType 决定（1=秒，2=分钟）
     * 用途：用于滑动窗口限流，统计最近 statTime 时间内的请求次数
     * 示例：如果 statTime=60, statTimeType=1，表示统计最近60秒内的请求次数
     * 注意：在 getDepthRuleParameter() 方法中，如果 statTimeType=2（分钟），会转换为秒（statTime * 60）
     */
    private Integer statTime;
    
    /**
     * 统计时间单位类型
     * 作用：定义 statTime 的单位
     * 取值：1=秒，2=分钟
     * 用途：在构建规则参数时，如果为分钟类型，需要转换为秒（statTime * 60）
     * 示例：statTime=5, statTimeType=2 表示5分钟，最终会转换为300秒
     */
    private Integer statTimeType;
    
    /**
     * 限流阈值
     * 作用：在统计时间窗口内，允许的最大请求次数
     * 用途：当请求次数达到或超过此阈值时，触发限流
     * 示例：threshold=100 表示在 statTime 时间内，如果请求次数达到100次，则触发限流
     * 在 Lua 脚本中判断：if (rule_trigger_count - depth_rule_threshold) >= 0 则触发限流
     */
    private Integer threshold;
    
    /**
     * 规则生效限制时间（数值）
     * 作用：当触发限流后，限制持续多长时间
     * 单位：由 effectiveTimeType 决定（1=秒，2=分钟）
     * 用途：在 Lua 脚本中，当触发限流时，会设置一个限流锁（depthRuleLimit），过期时间为 effectiveTime
     * 在 effectiveTime 时间内，所有请求都会被限流拦截
     * 示例：effectiveTime=300, effectiveTimeType=1 表示触发限流后，限制持续300秒（5分钟）
     * 注意：在 getDepthRuleParameter() 方法中，如果 effectiveTimeType=2（分钟），会转换为秒（effectiveTime * 60）
     */
    private Integer effectiveTime;
    
    /**
     * 生效时间单位类型
     * 作用：定义 effectiveTime 的单位
     * 取值：1=秒，2=分钟
     * 用途：在构建规则参数时，如果为分钟类型，需要转换为秒（effectiveTime * 60）
     * 示例：effectiveTime=5, effectiveTimeType=2 表示5分钟，最终会转换为300秒
     */
    private Integer effectiveTimeType;
    
    /**
     * 限制的API路径
     * 作用：指定该深度规则应用于哪个API接口
     * 用途：用于规则匹配，只有匹配的API才会应用此深度规则
     * 示例："/api/user/login" 表示此规则只对登录接口生效
     * 注意：如果为空，可能表示对所有API生效，或者需要配合其他字段使用
     */
    private String limitApi;
    
    /**
     * 触发限流时的提示消息
     * 作用：当触发限流时，返回给客户端的错误提示信息
     * 用途：在 ApiRestrictService 中，如果 messageIndex != -1，会使用对应深度规则的 message
     * 示例："请求过于频繁，请稍后再试" 或 "您在该时间段内请求次数过多，请稍后再试"
     * 注意：如果 message 为空，会使用默认消息 BaseCode.API_RULE_TRIGGER.getMsg()
     */
    private String message;
    
    /**
     * 规则状态
     * 作用：标识该深度规则是否启用
     * 取值：通常 1=启用，0=禁用
     * 用途：只有状态为启用的规则才会被应用
     * 注意：在查询规则列表时，可能会过滤掉状态为禁用的规则
     */
    private Integer status;
    
    /**
     * 规则创建时间
     * 作用：记录该深度规则是什么时候创建的
     * 用途：用于审计、日志记录、规则管理界面显示
     * 格式：Date 类型，包含日期和时间信息
     */
    private Date createTime;
}
