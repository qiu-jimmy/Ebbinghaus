package cn.zoom.ebh.service;

import java.time.LocalDate;

/**
 * 每日预复习计划表 Service 接口
 */
public interface DailyReviewPlanService {

    void generateDailyReviewPlan();
    void generateDailyReviewPlan(Long userId, LocalDate today);
}






