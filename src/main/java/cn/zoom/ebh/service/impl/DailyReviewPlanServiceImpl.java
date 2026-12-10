package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.entity.DailyReviewPlan;
import cn.zoom.ebh.entity.EbbinghausPlan;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.DailyReviewPlanMapper;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.service.DailyReviewPlanService;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.HashSet;
import java.util.Set;

/**
 * 每日预复习计划表 Service 实现类
 */
@Service
public class DailyReviewPlanServiceImpl extends ServiceImpl<DailyReviewPlanMapper, DailyReviewPlan> implements DailyReviewPlanService {

    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;
    @Resource
    private DailyReviewPlanMapper dailyReviewPlanMapper;
    @Resource
    private JdbcTemplate jdbc;


    /**
     * 定时生成每日预复习计划
     */
    @Transactional
    public void generateDailyReviewPlan() {
        generateDailyReviewPlan(getUserIdBySaToken(), LocalDate.now());
    }

    @Override
    @Transactional
    public void generateDailyReviewPlan(Long userId, LocalDate today) {
        // Serialize generation for this account, including concurrent calls from the mini program.
        if (jdbc.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", Long.class, userId).isEmpty()) {
            return;
        }
        Set<Long> scheduled = new HashSet<>(dailyReviewPlanMapper.findScheduledItemIds(userId, today));
        List<EbbinghausPlan> ebbinghausPlanList = ebbinghausPlanMapper.getEbbinghausPlanByUserId(userId);
        for (EbbinghausPlan ebbinghausPlan : ebbinghausPlanList) {
            if (scheduled.contains(ebbinghausPlan.getMemoryItemId()) || ebbinghausPlan.getCategoryId() == null
                    || Boolean.TRUE.equals(ebbinghausPlan.getIsCompleted())) {
                continue;
            }
            String revDate = "";
            String reviewDates = ebbinghausPlan.getReviewDates();
            // 2. 分割为日期数组（按逗号分割）
            String[] datas = reviewDates.split(",");
            // 3. 获取今天的日期（LocalDate不包含时间，适合日期比对）
            // 4. 定义日期格式（与字符串格式匹配：yyyy-MM-dd）
            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
            for (int i = 0; i < datas.length; i++) {
                LocalDate date = LocalDate.parse(datas[i], formatter);
                // 如果datas[i]比今天还大就跳出循环
                if (date.isAfter(today)) {
                    break;
                }
                // 比对逻辑(找到今天需复习的任务)
                if (date.isEqual(today)&& ebbinghausPlan.getCurrentStage() < (i + 1)) {
                    insertDailyReview(ebbinghausPlan, i, today);
                    break;
                }
                // 错误逻辑：要复习的天是昨天，而且昨天没复习，继续安排复习 而且计划表中复习日子都往后推一天（缺陷：如果前几天都没登录，则检测不出来）
                // 正确逻辑：要复习的日子在今天之前，而且当前阶段数小于该阶段数，继续安排复习 而且计划表中复习日子都往后推相隔的这些天
//                if (date.isEqual(today.minusDays(1)) && ebbinghausPlan.getCurrentStage() < (i + 1)) {
                if (date.isBefore(today) && ebbinghausPlan.getCurrentStage() < (i + 1)) {
                    long unReviewDays = ChronoUnit.DAYS.between(date, today);
                    // Arrays.copyOfRange(原数组, 起始索引（包含）, 结束索引（不包含）)
                    String[] updateDatas = Arrays.copyOfRange(datas, i, datas.length);
                    for (String updateData : updateDatas) {
                        LocalDate newDate = LocalDate.parse(updateData, formatter);
                        newDate = newDate.plusDays(unReviewDays);
                        updateData = newDate.format(formatter);
                        revDate = revDate + updateData + ",";
                    }
                    ebbinghausPlan.setReviewDates(revDate);
                    ebbinghausPlanMapper.updateById(ebbinghausPlan);
                    insertDailyReview(ebbinghausPlan, ebbinghausPlan.getCurrentStage(), today);
                    break;
                }
                revDate = revDate + datas[i] + ",";
            }
        }
    }


    /**
     * 插入每日预复习计划
     *
     * @param ebbinghausPlan
     * @param i
     */
    private void insertDailyReview(EbbinghausPlan ebbinghausPlan, int i, LocalDate today) {
        DailyReviewPlan dailyReviewPlan = new DailyReviewPlan();
        Long userId = ebbinghausPlan.getUserId();
        Long memoryItemId = ebbinghausPlan.getMemoryItemId();
        Long categoryId = ebbinghausPlan.getCategoryId();
        Integer currentStage = i + 1;
        dailyReviewPlan.setUserId(userId);
        dailyReviewPlan.setMemoryItemId(memoryItemId);
        dailyReviewPlan.setCategoryId(categoryId);
        dailyReviewPlan.setReviewDate(today);
        dailyReviewPlan.setReviewStage(currentStage);
        dailyReviewPlan.setCreatedAt(LocalDateTime.now());
        dailyReviewPlan.setUpdatedAt(LocalDateTime.now());
        dailyReviewPlanMapper.insert(dailyReviewPlan);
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





