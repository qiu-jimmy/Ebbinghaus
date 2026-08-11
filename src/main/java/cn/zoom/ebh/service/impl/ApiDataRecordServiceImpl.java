package cn.zoom.ebh.service.impl;

import cn.zoom.ebh.dto.ApiDataDto;
import cn.zoom.ebh.entity.ApiDataRecord;
import cn.zoom.ebh.mapper.ApiDataRecordMapper;
import cn.zoom.ebh.service.ApiDataRecordService;
import cn.zoom.ebh.service.IpBlacklistService;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: API数据记录服务实现类
 * @author: 阿星不是程序员
 **/
@Slf4j
@Service
public class ApiDataRecordServiceImpl extends ServiceImpl<ApiDataRecordMapper, ApiDataRecord> implements ApiDataRecordService {

    private final ApiDataRecordMapper apiDataRecordMapper;
    private final IpBlacklistService ipBlacklistService;

    public ApiDataRecordServiceImpl(ApiDataRecordMapper apiDataRecordMapper, IpBlacklistService ipBlacklistService) {
        this.apiDataRecordMapper = apiDataRecordMapper;
        this.ipBlacklistService = ipBlacklistService;
    }

    @Override
    @Transactional
    public boolean saveApiDataRecord(ApiDataDto apiDataDto) {
        try {
            ApiDataRecord record = new ApiDataRecord();
            BeanUtils.copyProperties(apiDataDto, record);
            record.setCreatedAt(LocalDateTime.now());
            record.setUpdatedAt(LocalDateTime.now());
            return save(record);
        } catch (Exception e) {
            log.error("Failed to save API data record for IP: {}", apiDataDto.getApiAddress(), e);
            return false;
        }
    }

    @Override
    @Transactional
    public void processApiDataAndCheckBlacklist(ApiDataDto apiDataDto) {
        try {
            // 1. 保存API调用记录
            boolean saved = saveApiDataRecord(apiDataDto);
            if (!saved) {
                log.warn("Failed to save API data record for IP: {}", apiDataDto.getApiAddress());
            }

            // 2. 检查是否为恶意IP并加入黑名单
            String ipAddress = apiDataDto.getApiAddress();
            Integer type = apiDataDto.getType();

            // 如果是规则触发类型（1=普通规则，2=深度规则），检查是否需要加入黑名单
            if (type != null && (type == 1 || type == 2)) {
                checkAndAddToBlacklist(ipAddress, type);
            }

        } catch (Exception e) {
            log.error("Failed to process API data and check blacklist for IP: {}", apiDataDto.getApiAddress(), e);
        }
    }

    /**
     * 检查IP并根据规则加入黑名单
     * @param ipAddress IP地址
     * @param violationType 违规类型（1=普通规则触发，2=深度规则触发）
     */
    private void checkAndAddToBlacklist(String ipAddress, Integer violationType) {
        try {
            // 检查IP是否已经在黑名单中
            if (ipBlacklistService.isIpBlocked(ipAddress)) {
                log.info("IP {} is already in blacklist", ipAddress);
                return;
            }

            // 统计最近1小时内的违规次数
            LocalDateTime now = LocalDateTime.now();
            LocalDateTime oneHourAgo = now.minusHours(1);
            int recentViolations = apiDataRecordMapper.countViolationsByIpAndTimeRange(ipAddress, oneHourAgo, now);

            // 统计最近24小时内的违规次数
            LocalDateTime oneDayAgo = now.minusDays(1);
            int dailyViolations = apiDataRecordMapper.countViolationsByIpAndTimeRange(ipAddress, oneDayAgo, now);

            String banReason = null;
            Integer banDurationMinutes = null;

            // 根据违规次数和类型判断是否加入黑名单
            if (violationType == 2) { // 深度规则触发
                banReason = "深度规则触发 - 多次违规";
                banDurationMinutes = 60; // 封禁1小时
            } else if (recentViolations >= 10) { // 1小时内10次以上违规
                banReason = "频繁违规 - 1小时内触发" + recentViolations + "次规则";
                banDurationMinutes = 30; // 封禁30分钟
            } else if (dailyViolations >= 50) { // 24小时内50次以上违规
                banReason = "严重违规 - 24小时内触发" + dailyViolations + "次规则";
                banDurationMinutes = 1440; // 封禁24小时
            }

            if (banReason != null) {
                boolean added = ipBlacklistService.addToBlacklist(ipAddress, banReason, banDurationMinutes);
                if (added) {
                    log.warn("Added IP {} to blacklist. Reason: {}", ipAddress, banReason);
                } else {
                    log.error("Failed to add IP {} to blacklist", ipAddress);
                }
            }

        } catch (Exception e) {
            log.error("Failed to check and add IP to blacklist: {}", ipAddress, e);
        }
    }
}
