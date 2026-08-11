package cn.zoom.ebh.service;


import cn.zoom.ebh.bo.ApiRestrictData;
import cn.zoom.ebh.constant.ApiRuleType;
import cn.zoom.ebh.constant.BaseCode;
import cn.zoom.ebh.constant.RedisKeyManage;
import cn.zoom.ebh.constant.RuleTimeUnit;
import cn.zoom.ebh.dto.ApiDataDto;
import cn.zoom.ebh.lua.ApiRestrictCacheOperate;
import cn.zoom.ebh.properties.GatewayProperty;
import cn.zoom.ebh.redis.RedisCache;
import cn.zoom.ebh.redis.RedisKeyBuild;
import cn.zoom.ebh.utils.DateUtils;
import cn.zoom.ebh.vo.DepthRuleVo;
import cn.zoom.ebh.vo.RuleVo;
import com.alibaba.fastjson.JSON;
import com.alibaba.fastjson.JSONObject;
import com.baomidou.mybatisplus.core.toolkit.StringUtils;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.util.PathMatcher;

import java.util.*;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料 
 * @description: 接口请求记录
 * @author: 阿星不是程序员
 **/
@Slf4j
@Component
public class ApiRestrictService {

    @Resource
    private RedisCache redisCache;
    @Autowired
    private GatewayProperty gatewayProperty;
    
//    @Autowired(required = false)
//    private ApiDataMessageSend apiDataMessageSend;
    
    @Autowired
    private ApiRestrictCacheOperate apiRestrictCacheOperate;

    @Autowired
    private StringRedisTemplate stringRedisTemplate;

//    @Autowired
//    private UidGenerator uidGenerator;

    public boolean checkApiRestrict(String requestUri){
        if (gatewayProperty.getApiRestrictPaths() != null) {
            for (String apiRestrictPath : gatewayProperty.getApiRestrictPaths()) {
                PathMatcher matcher = new AntPathMatcher();
                if(matcher.match(apiRestrictPath, requestUri)){
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * @param id userId
     * @param url 请求路径
     * @param request 请求
     */
    public void apiRestrict(String id, String url, HttpServletRequest request) throws Exception {
        // 检查该url是否要进行限流
        if (checkApiRestrict(url)) {
            long triggerResult = 0L;
            long triggerCallStat = 0L;
            long apiCount;
            long threshold;
            long messageIndex;
            String message = "";

            // 拿到请求ip
            String ip = getIpAddress(request);
            // ip + userId + url
            StringBuilder stringBuilder = new StringBuilder(ip);
            if (StringUtils.isNotEmpty(id)) {
                stringBuilder.append("_").append(id);
            }
            String commonKey = stringBuilder.append("_").append(url).toString();
            try {
                List<DepthRuleVo> depthRuleVoList = new ArrayList<>();
                // 拿普通规则 all_rule_hash,rule
                RuleVo ruleVo = redisCache.getForHash(RedisKeyBuild.createRedisKey(RedisKeyManage.ALL_RULE_HASH), RedisKeyBuild.createRedisKey(RedisKeyManage.RULE).getRelKey(),RuleVo.class);

                //规则类型 0：不存在 1：普通规则 2：深度规则
                int apiRuleType = ApiRuleType.NO_RULE.getCode(); // 0 NO_RULE(0,"没有规则"),
                // 如果普通规则不为空
                if (Optional.ofNullable(ruleVo).isPresent()) {
                    apiRuleType = ApiRuleType.RULE.getCode(); // RULE(1,"普通规则"),
                    message = ruleVo.getMessage();
                }

                // apiRuleType为2或1
                if (apiRuleType == ApiRuleType.RULE.getCode()) {

                    /**
                     *  这句话的作用是：断言（断定）ruleVo 不等于 null。
                     * 如果 ruleVo 确实不为 null（条件成立），程序会继续正常执行；
                     * 如果 ruleVo 是 null（条件不成立），JVM 会抛出 AssertionError 异常，中断程序运行。
                     **/
                    assert ruleVo != null;
                    // commonKey = ip + userId + url
                    JSONObject parameter = getRuleParameter(apiRuleType,commonKey,ruleVo);// 规则构建

                    // 执行lua脚本
                    ApiRestrictData apiRestrictData = apiRestrictCacheOperate
                            .apiRuleOperate(Collections.singletonList(JSON.toJSONString(parameter)), new Object[]{});
                    //是否需要进行限制
                    triggerResult = apiRestrictData.getTriggerResult();
                    //是否进行保存记录
                    triggerCallStat = apiRestrictData.getTriggerCallStat();
                    //请求数
                    apiCount = apiRestrictData.getApiCount();
                    //规则阈值
                    threshold = apiRestrictData.getThreshold();
                    //定制的规则提示语
                    messageIndex = apiRestrictData.getMessageIndex();
                    if (messageIndex != -1) {
                        message = Optional.ofNullable(depthRuleVoList.get((int)messageIndex))
                                .map(DepthRuleVo::getMessage)
                                .filter(StringUtils::isNotEmpty)
                                .orElse(message);
                    }
                    log.info("api rule [key : {}], [triggerResult : {}], [triggerCallStat : {}], [apiCount : {}], [threshold : {}]",commonKey,triggerResult,triggerCallStat,apiCount,threshold);
                }
            }catch (Exception e) {
                log.error("redis Lua eror", e);
            }
            // 请求超过阈值时，triggerResult == 1
            if (triggerResult == 1) {
                if (triggerCallStat == 0) {
                    saveApiData(request, url, (int)triggerCallStat/**1**/);
                }
                String defaultMessage = BaseCode.API_RULE_TRIGGER.getMsg();
                if (StringUtils.isNotEmpty(message)) {
                    defaultMessage = message;
                }
                // 最后抛出异常，禁止访问
                throw new Exception(defaultMessage);
            }
        }
    }



    /**
     * 普通规则构建
     * */
    public JSONObject getRuleParameter(int apiRuleType, String commonKey, RuleVo ruleVo){
        JSONObject parameter = new JSONObject();

        parameter.put("apiRuleType",apiRuleType);
        //普通规则中要进行统计请求数
        String ruleKey = "rule_api_limit" + "_" + commonKey;
        parameter.put("ruleKey",ruleKey);
        //普通规则中进行统计的时间
        parameter.put("statTime",String.valueOf(Objects.equals(ruleVo.getStatTimeType(), RuleTimeUnit.SECOND.getCode()/**1**/) ? ruleVo.getStatTime() : ruleVo.getStatTime() * 60));
        //普通规则中进行统计的阈值
        parameter.put("threshold",ruleVo.getThreshold());
        //普通规则超过阈值后限制的时间
        parameter.put("effectiveTime",String.valueOf(Objects.equals(ruleVo.getEffectiveTimeType(), RuleTimeUnit.SECOND.getCode()) ? ruleVo.getEffectiveTime() : ruleVo.getEffectiveTime() * 60));
        //实现普通规则执行限制
        /**
         * 作用：生成用于标记“当前是否处于限制状态”的 Redis key。
         * 说明：
         * RedisKeyManage.RULE_LIMIT 的模板是 "rule_limit_%s"
         * commonKey 是规则唯一标识（如 API 路径+用户ID）
         * 最终 key 类似：rule_limit_api/user/login_user123
         * 在 Lua 脚本中的使用：
         * 当请求超过阈值时，设置该 key 并设置过期时间（使用上面的 effectiveTime）
         * 后续请求检查该 key 是否存在，存在则拒绝访问
         * 过期后自动解除限制
         * **/
        parameter.put("ruleLimitKey", RedisKeyBuild.createRedisKey(RedisKeyManage.RULE_LIMIT,commonKey).getRelKey());
        //进行统计超过普通规则的数量sorted set结构
        /**
         * 作用：生成用于统计“超过阈值次数”的 Redis Sorted Set（有序集合）key。
         * 说明：
         * RedisKeyManage.Z_SET_RULE_STAT 的模板是 "z_set_rule_stat_%s"
         * 最终 key 类似：z_set_rule_stat_api/user/login_user123
         * 在 Lua 脚本中的使用：
         * 当触发限制时，将时间戳和请求数作为成员添加到该有序集合
         * 用于深度规则（apiRuleType == 2）的统计：
         * 在时间窗口内统计触发次数
         * 支持滑动窗口限流
         * 通过 zcount 计算指定时间范围内的触发次数
         * **/
        parameter.put("zSetRuleStatKey", RedisKeyBuild.createRedisKey(RedisKeyManage.Z_SET_RULE_STAT,commonKey).getRelKey());

        return parameter;
    }






    
    /**
      * 获取请求的归属IP地址 (Servlet版本)
      *
      * @param request 请求
      */
    public static String getIpAddress(HttpServletRequest request) {
        String unknown = "unknown";
        String split = ",";

        String ip = request.getHeader("x-forwarded-for");
        if (ip != null && ip.length() != 0 && !unknown.equalsIgnoreCase(ip)) {
            // 多次反向代理后会有多个ip值，第一个ip才是真实ip
            if (ip.contains(split)) {
                ip = ip.split(split)[0];
            }
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getHeader("Proxy-Client-IP");
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getHeader("WL-Proxy-Client-IP");
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getHeader("HTTP_CLIENT_IP");
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getHeader("HTTP_X_FORWARDED_FOR");
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getHeader("X-Real-IP");
        }
        if (ip == null || ip.length() == 0 || unknown.equalsIgnoreCase(ip)) {
            ip = request.getRemoteAddr();
        }
        return ip;
    }

    /**
      * 获取请求的归属IP地址 (WebFlux版本)
      *
      * @param request 请求
      */

    public void saveApiData(HttpServletRequest request, String apiUrl, Integer type){
        ApiDataDto apiDataDto = new ApiDataDto();
        apiDataDto.setApiAddress(getIpAddress(request));
        apiDataDto.setApiUrl(apiUrl);
        apiDataDto.setCreateTime(DateUtils.now());
        apiDataDto.setCallDayTime(DateUtils.nowStr(DateUtils.FORMAT_DATE));
        apiDataDto.setCallHourTime(DateUtils.nowStr(DateUtils.FORMAT_HOUR));
        apiDataDto.setCallMinuteTime(DateUtils.nowStr(DateUtils.FORMAT_MINUTE));
        apiDataDto.setCallSecondTime(DateUtils.nowStr(DateUtils.FORMAT_SECOND));
        apiDataDto.setType(type);

        // 使用Redis Stream发送消息
        try {
            Map<String, String> fields = new HashMap<>();
            fields.put("data", JSON.toJSONString(apiDataDto));
            stringRedisTemplate.opsForStream().add("api-data-stream", fields);
        } catch (Exception e) {
            log.error("Redis Stream send message error", e);
        }
    }
}
