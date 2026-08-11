package cn.zoom.ebh.service;

import cn.zoom.ebh.entity.IpBlacklist;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: IP黑名单服务接口
 * @author: 阿星不是程序员
 **/
public interface IpBlacklistService {

    /**
     * 检查IP是否在黑名单中
     * @param ipAddress IP地址
     * @return 是否在黑名单中
     */
    boolean isIpBlocked(String ipAddress);

    /**
     * 添加IP到黑名单
     * @param ipAddress IP地址
     * @param banReason 封禁原因
     * @param banDurationMinutes 封禁时长（分钟），null表示永久封禁
     * @return 是否添加成功
     */
    boolean addToBlacklist(String ipAddress, String banReason, Integer banDurationMinutes);

    /**
     * 从黑名单中移除IP
     * @param ipAddress IP地址
     * @return 是否移除成功
     */
    boolean removeFromBlacklist(String ipAddress);

    /**
     * 清理过期的黑名单记录
     */
    void cleanExpiredRecords();

    /**
     * 根据IP地址获取黑名单记录
     * @param ipAddress IP地址
     * @return 黑名单记录
     */
    IpBlacklist getBlacklistRecord(String ipAddress);
}
