package cn.zoom.ebh.service;

import cn.zoom.ebh.entity.CheckInRecords;
import com.baomidou.mybatisplus.extension.service.IService;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 签到记录服务接口
 * @author zoom
 * @date 2025-01-21
 */
public interface CheckInRecordsService extends IService<CheckInRecords> {

    /**
     * 签到
     * @param studyHours 学习时长
     */
    void sign(BigDecimal studyHours, Boolean isFirstSign);

    /**
     * 获取签到记录
     * @return
     */
    List<LocalDate> allSign();

    Boolean todayIsSign();
}


