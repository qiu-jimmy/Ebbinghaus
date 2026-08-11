package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.UserStatsBO;
import cn.zoom.ebh.entity.CheckInRecords;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.CheckInRecordsMapper;
import cn.zoom.ebh.service.CheckInRecordsService;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 签到记录服务实现类
 * @author zoom
 * @date 2025-01-21
 */
@Service
public class CheckInRecordsServiceImpl extends ServiceImpl<CheckInRecordsMapper, CheckInRecords> implements CheckInRecordsService {

    @Resource
    private CheckInRecordsMapper checkInRecordsMapper;

    /**
     * 添加签到记录
     * @param studyHours 学习时长
     */
    public void sign(BigDecimal studyHours, Boolean isFirstSign) {

        Long userId = getUserIdBySaToken();
        // 不是第一次签到
        if(!isFirstSign){
            CheckInRecords checkInRecords = checkInRecordsMapper.RecentCheck(userId);
            if (checkInRecords != null){
                checkInRecords.setTotalHours(checkInRecords.getTotalHours().add(studyHours));
                checkInRecords.setStudyHours(checkInRecords.getStudyHours().add(studyHours));
            }
            checkInRecordsMapper.updateById(checkInRecords);
            return;
        }
        CheckInRecords checkInRecords = new CheckInRecords();
        checkInRecords.setUserId(userId);
        checkInRecords.setStudyHours(studyHours);
        LocalDateTime now = LocalDateTime.now();
        // 如果now是凌晨0：00-2：00 则签昨天的日期
        int hour = now.getHour();
        if (hour >= 0 && hour < 2) {
            checkInRecords.setCheckInDate(LocalDate.now().minusDays(1));
        }else {
            checkInRecords.setCheckInDate(LocalDate.now());
        }
        checkInRecords.setCreatedAt(LocalDateTime.now());
        CheckInRecords checkInRecord = checkInRecordsMapper.selectAllByUserIdOrderByDate(userId);
        if(checkInRecord != null){
        checkInRecords.setTotalHours(checkInRecord.getTotalHours().add(studyHours));
        checkInRecords.setTotalDays(checkInRecord.getTotalDays() + 1);
        if(checkInRecord.getCheckInDate().plusDays(1).isEqual(LocalDate.now())){
            checkInRecords.setContinuousDays(checkInRecord.getContinuousDays() + 1);
        }else{
            checkInRecords.setContinuousDays(1);
        }
        }else {
            checkInRecords.setContinuousDays(1);
            checkInRecords.setTotalDays(1);
            checkInRecords.setTotalHours(studyHours);
        }
        checkInRecordsMapper.insert(checkInRecords);

    }

    /**
     * 获取签到记录
     * @return
     */
    public List<LocalDate> allSign() {
        Long userId = getUserIdBySaToken();
        List<LocalDate> localDates = checkInRecordsMapper.allSign(userId);
        return localDates;
    }

    @Override
    public Boolean todayIsSign() {
        Long userId = getUserIdBySaToken();
        LocalDateTime now = LocalDateTime.now();
        // 如果now是凌晨0：00-2：00 看昨天2:00-今天2：00有无签到记录
        int hour = now.getHour();
        if (hour >= 0 && hour < 2) {
        return checkInRecordsMapper.todayIsSignT(userId);
        }
        return checkInRecordsMapper.todayIsSign(userId);
    }

    private Long getUserIdBySaToken(){
        // 检查是否已登录
        if (!StpUtil.isLogin()) {
            throw new getUserBySaTokenException("用户未登录，请先登录");
        }
        Long userId = StpUtil.getLoginIdAsLong();

        return userId;
    }
}


