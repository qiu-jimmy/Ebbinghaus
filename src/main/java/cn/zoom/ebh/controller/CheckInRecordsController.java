package cn.zoom.ebh.controller;

import cn.zoom.ebh.entity.CheckInRecords;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.CheckInRecordsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 签到记录控制器
 * @author zoom
 * @date 2025-01-21
 */
@RestController
@RequestMapping("/checkInRecords")
public class CheckInRecordsController {

    @Autowired
    private CheckInRecordsService checkInRecordsService;

    @GetMapping("/sign")
    public Result sign(@RequestParam BigDecimal studyHours, @RequestParam Boolean isFirstSign) {
        checkInRecordsService.sign(studyHours, isFirstSign);
        return Result.success();
    }

    @GetMapping("/allSign")
    public Result<List<LocalDate>> allSign(){
        List<LocalDate> localDates = checkInRecordsService.allSign();
        return Result.success(localDates);
    }

    @GetMapping("/todayIsSign")
    public Result<Boolean> todayIsSign(){
        return Result.success(checkInRecordsService.todayIsSign());
    }
}


