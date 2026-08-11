package cn.zoom.ebh.service.impl;

import cn.zoom.ebh.entity.IpBlacklist;
import cn.zoom.ebh.mapper.IpBlacklistMapper;
import cn.zoom.ebh.service.IpBlacklistService;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: IP黑名单服务实现类
 * @author: 阿星不是程序员
 **/
@Slf4j
@Service
public class IpBlacklistServiceImpl extends ServiceImpl<IpBlacklistMapper, IpBlacklist> implements IpBlacklistService {

    private final IpBlacklistMapper ipBlacklistMapper;

    public IpBlacklistServiceImpl(IpBlacklistMapper ipBlacklistMapper) {
        this.ipBlacklistMapper = ipBlacklistMapper;
    }

    @Override
    public boolean isIpBlocked(String ipAddress) {
        return ipBlacklistMapper.isIpBlocked(ipAddress, LocalDateTime.now());
    }

    @Override
    @Transactional
    public boolean addToBlacklist(String ipAddress, String banReason, Integer banDurationMinutes) {
        try {
            // 先清理过期记录
            cleanExpiredRecords();

            // 检查是否已经在黑名单中
            IpBlacklist existing = ipBlacklistMapper.selectByIpAddress(ipAddress);
            if (existing != null) {
                // 更新现有记录
                existing.setBanReason(banReason);
                existing.setBanStartTime(LocalDateTime.now());
                if (banDurationMinutes != null) {
                    existing.setBanEndTime(LocalDateTime.now().plusMinutes(banDurationMinutes));
                } else {
                    existing.setBanEndTime(null); // 永久封禁
                }
                existing.setStatus(1);
                existing.setUpdatedAt(LocalDateTime.now());
                return updateById(existing);
            } else {
                // 创建新记录
                IpBlacklist blacklist = new IpBlacklist();
                blacklist.setIpAddress(ipAddress);
                blacklist.setBanReason(banReason);
                blacklist.setBanStartTime(LocalDateTime.now());
                if (banDurationMinutes != null) {
                    blacklist.setBanEndTime(LocalDateTime.now().plusMinutes(banDurationMinutes));
                } else {
                    blacklist.setBanEndTime(null); // 永久封禁
                }
                blacklist.setStatus(1);
                return save(blacklist);
            }
        } catch (Exception e) {
            log.error("Failed to add IP to blacklist: {}", ipAddress, e);
            return false;
        }
    }

    @Override
    @Transactional
    public boolean removeFromBlacklist(String ipAddress) {
        try {
            LambdaUpdateWrapper<IpBlacklist> wrapper = new LambdaUpdateWrapper<>();
            wrapper.eq(IpBlacklist::getIpAddress, ipAddress)
                   .set(IpBlacklist::getStatus, 0)
                   .set(IpBlacklist::getUpdatedAt, LocalDateTime.now());
            return update(wrapper);
        } catch (Exception e) {
            log.error("Failed to remove IP from blacklist: {}", ipAddress, e);
            return false;
        }
    }

    @Override
    @Transactional
    public void cleanExpiredRecords() {
        try {
            List<IpBlacklist> expiredRecords = ipBlacklistMapper.selectExpiredRecords(LocalDateTime.now());
            if (!expiredRecords.isEmpty()) {
                String ids = expiredRecords.stream()
                        .map(record -> record.getId().toString())
                        .collect(Collectors.joining(","));
                ipBlacklistMapper.batchUpdateExpiredStatus(ids);
                log.info("Cleaned {} expired blacklist records", expiredRecords.size());
            }
        } catch (Exception e) {
            log.error("Failed to clean expired blacklist records", e);
        }
    }

    @Override
    public IpBlacklist getBlacklistRecord(String ipAddress) {
        return ipBlacklistMapper.selectByIpAddress(ipAddress);
    }
}
