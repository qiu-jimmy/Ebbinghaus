package cn.zoom.ebh.vo;

import lombok.Data;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料 
 * @description: 普通对象 返回vo
 * @author: 阿星不是程序员
 **/
@Data
public class RuleVo {
    
    /**
     * 规则ID
     * 唯一标识一条限流规则
     */
    private String id;
    
    /**
     * 统计时间窗口（单位由statTimeType决定）
     * 作用：在多少时间内统计请求次数，用于限流计算
     * - 普通规则：作为Redis计数器的过期时间，表示在这个时间窗口内统计请求次数
     * - 深度规则：用于计算滑动时间窗口范围，统计最近statTime秒内的请求次数
     * 注意：如果statTimeType=1(秒)，直接使用；否则会转换为秒（statTime * 60）
     */
    private Integer statTime;
    
    /**
     * 统计时间单位类型
     * 1=秒，其他=分钟
     */
    private Integer statTimeType;
    
    /**
     * 限流阈值
     * 作用：当请求次数达到或超过这个值时触发限流
     * 在Lua脚本中判断：if (count - threshold) >= 0 则触发限流
     * 例如：threshold=100，表示在statTime时间窗口内，请求次数达到100次时触发限流
     */
    private Integer threshold;
    
    /**
     * 规则生效限制时间（单位由effectiveTimeType决定）
     * 作用：限流触发后，限制持续多长时间
     * 在Lua脚本中：当触发限流时，会设置一个限流锁（ruleLimitKey），过期时间为effectiveTime
     * 在effectiveTime时间内，所有请求都会被限流拦截
     * 注意：如果effectiveTimeType=1(秒)，直接使用；否则会转换为秒（effectiveTime * 60）
     */
    private Integer effectiveTime;
    
    /**
     * 生效时间单位类型
     * 1=秒，其他=分钟
     */
    private Integer effectiveTimeType;
    
    /**
     * 限制的API路径
     * 作用：标识此规则应用于哪些API接口
     * 可用于规则管理和配置，标识规则的作用范围
     */
    private String limitApi;
    
    /**
     * 提示信息
     * 作用：当限流触发时，返回给用户的错误提示信息
     * 如果为空，则使用默认提示信息（BaseCode.API_RULE_TRIGGER.getMsg()）
     * 在ApiRestrictService中：当triggerResult=1时，会抛出异常并返回此消息
     */
    private String message;
    
    /**
     * 规则状态
     * 1=生效(RUN)，0=禁用(STOP)
     * 只有状态为1的规则才会被加载到Redis缓存中，参与限流判断
     * 在RuleService.saveAllRuleCache()中：只查询status=RuleStatus.RUN.getCode()的规则
     */
    private Integer status;
}
