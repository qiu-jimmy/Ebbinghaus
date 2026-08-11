package cn.zoom.ebh.controller;

import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.DailyReviewPlanService;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * @param
 * @return
 * @Date: 2025-11-04-15:11
 */
@RestController
@RequestMapping("/dailyReview")
@Slf4j
public class DailyReviewPlanController {
    @Resource
    private DailyReviewPlanService dailyReviewPlanService;

    @GetMapping("/getDailyReview")
    public Result getDailyReview(){
        log.info("获取每日预复习计划");
        dailyReviewPlanService.generateDailyReviewPlan();
        return Result.success();
    }
}
