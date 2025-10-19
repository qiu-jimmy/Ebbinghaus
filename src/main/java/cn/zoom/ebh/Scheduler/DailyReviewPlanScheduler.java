package cn.zoom.ebh.Scheduler;

import cn.zoom.ebh.service.DailyReviewPlanService;
import jakarta.annotation.Resource;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * @param
 * @return
 * @Date: 2025-10-19-11:41
 */
@Component
@EnableScheduling
public class DailyReviewPlanScheduler {

    @Resource
    private DailyReviewPlanService dailyReviewPlanService;

    @Scheduled(cron = "0 0 2 * * ?")  // 每天凌晨2点执行
    public void generateDailyReviewPlan() {
        dailyReviewPlanService.generateDailyReviewPlan();
    }
}
