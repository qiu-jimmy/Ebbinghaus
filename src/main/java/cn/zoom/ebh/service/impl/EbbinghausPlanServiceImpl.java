package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.EbbinghausPlanBO;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.ReviewButtonDTO;
import cn.zoom.ebh.entity.DailyReviewPlan;
import cn.zoom.ebh.entity.EbbinghausPlan;
import cn.zoom.ebh.entity.MemoryCurve;
import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.DailyReviewPlanMapper;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.mapper.MemoryCurveMapper;
import cn.zoom.ebh.mapper.MemoryItemMapper;
import cn.zoom.ebh.service.EbbinghausPlanService;
import cn.zoom.ebh.vo.ReviewVO;
import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.conditions.update.Update;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.conditions.update.LambdaUpdateChainWrapper;
import com.baomidou.mybatisplus.extension.conditions.update.UpdateChainWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.apache.ibatis.session.SqlSessionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * 艾宾浩斯复习计划服务实现类
 * @author zoom
 * @date 2025-01-21
 */
@Service
public class EbbinghausPlanServiceImpl extends ServiceImpl<EbbinghausPlanMapper, EbbinghausPlan> implements EbbinghausPlanService {

    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;
    @Resource
    private RedisTemplate<String, Object> redisTemplate;
    @Resource
    private DailyReviewPlanMapper dailyReviewPlanMapper;
    @Resource
    private MemoryItemMapper memoryItemMapper;
    @Resource
    private MemoryCurveMapper memoryCurveMapper;

    /**
     * 展示今日复习计划
     * @return
     */
    @Transactional
    public List<ReviewVO> getReviewPlan() {
        Long userId = getUserIdBySaToken();
        LocalDate now = LocalDate.now();
        List<Long> memoryItemIds = dailyReviewPlanMapper.getMemoryItemId(userId, now);
        List<ReviewVO> reviewVOS = new ArrayList<>();
        if (memoryItemIds.isEmpty()){
            return reviewVOS;
        }
        Integer reviewNums = dailyReviewPlanMapper.getReviewNumsPlan(userId, now);
        for (Long memoryItemId : memoryItemIds) {
            ReviewVO reviewVO = new ReviewVO();
            reviewVO.setReviewNums(reviewNums);
            EbbinghausPlan ebbinghausPlan = ebbinghausPlanMapper.getPlanByMemoryItemId(memoryItemId);
            if (ebbinghausPlan == null){
                continue;
            }
            reviewVO.setCurrentStage(ebbinghausPlan.getCurrentStage());
            reviewVO.setTotalStages(ebbinghausPlan.getTotalStages());
            MemoryItem memoryItem = memoryItemMapper.selectById(memoryItemId);
            reviewVO.setTitle(memoryItem.getTitle());
            reviewVO.setContent(memoryItem.getContent());
            reviewVO.setHint(memoryItem.getHint());
            String string = Long.toString(memoryItemId);
            reviewVO.setMemoryItemId(string);
            reviewVOS.add(reviewVO);
        }
        return reviewVOS;
    }
    /**
     * 记得按钮
     * @param reviewButtonDTO
     */
    @Transactional
    public Boolean remember(ReviewButtonDTO reviewButtonDTO) {
        Long userId = getUserIdBySaToken();
        DailyReviewPlan dailyReviewPlan = dailyReviewPlanMapper.getIsCompletedByMemoryItemId(reviewButtonDTO.getMemoryItemId(), LocalDate.now());
        if(reviewButtonDTO.getReviewMode().equals("single")){
        if (dailyReviewPlan.getIsCompleted() == false) {
        UpdateRedisAndDailyReviewPlan(userId, reviewButtonDTO);
        }
        UpdateEbbinghausPlanCurrentStage(reviewButtonDTO);
        }
        // 轮询记忆模式
        // 如果不是第一次复习，复习时第一次就点击“记得”按钮则不在轮询，直接进入下一阶段
        Integer oldScore = dailyReviewPlan.getScore();
        if (oldScore == 0 && dailyReviewPlan.getReviewStage() > 1){
            UpdateRedisAndDailyReviewPlan(userId, reviewButtonDTO);
            UpdateEbbinghausPlanCurrentStage(reviewButtonDTO);
            return true;
        }
        Integer score = oldScore + 2;
        if(score >= 5 && dailyReviewPlan.getIsCompleted() == false){
            // 说明第一次就不记得 那么明天也推送复习
            if(dailyReviewPlan.getIsTomorrowReview() == 1 && dailyReviewPlan.getReviewStage() > 0){
                UpdateRedisAndDailyReviewPlan(userId, reviewButtonDTO);
                UpdateWrapper<EbbinghausPlan> updateWrapper = new UpdateWrapper<>();
                updateWrapper.lambda()
                        .set(EbbinghausPlan::getUpdatedAt, LocalDate.now())
                        .eq(EbbinghausPlan::getMemoryItemId, reviewButtonDTO.getMemoryItemId());
                ebbinghausPlanMapper.update(null,updateWrapper);
                return true;
            }
            UpdateRedisAndDailyReviewPlan(userId, reviewButtonDTO);
            UpdateEbbinghausPlanCurrentStage(reviewButtonDTO);
            return true;
        }else {
            dailyReviewPlanMapper.updateScore(dailyReviewPlan.getId(),score);
            return false;
        }
    }
    /**
     * 不记得按钮
     * @param reviewButtonDTO
     */
    public void UnRemember(ReviewButtonDTO reviewButtonDTO) {
        Long userId = getUserIdBySaToken();
        DailyReviewPlan dailyReviewPlan = dailyReviewPlanMapper.getIsCompletedByMemoryItemId(reviewButtonDTO.getMemoryItemId(), LocalDate.now());
        if(reviewButtonDTO.getReviewMode().equals("single")){
            UpdateWrapper<EbbinghausPlan> updateWrapper = new UpdateWrapper<>();
        if (dailyReviewPlan.getIsCompleted() == false) {
            UpdateRedisAndDailyReviewPlan(userId, reviewButtonDTO);
            updateWrapper.lambda()
                    .set(EbbinghausPlan::getUpdatedAt, LocalDate.now())
                    .eq(EbbinghausPlan::getMemoryItemId, reviewButtonDTO.getMemoryItemId());
            ebbinghausPlanMapper.update(null,updateWrapper);
            return;
        }
        updateWrapper.lambda()
                .setSql("current_stage = current_stage - 1")
                .eq(EbbinghausPlan::getMemoryItemId, reviewButtonDTO.getMemoryItemId());
        ebbinghausPlanMapper.update(null,updateWrapper);
        }
        // 轮询记忆模式
        Integer score = dailyReviewPlan.getScore() + 1;
        // 说明第一次就不记得 那么明天也推送复习 先标记一下
        if(score == 1){
            dailyReviewPlanMapper.updateIsTomorrowReview(reviewButtonDTO.getMemoryItemId());
        }
        dailyReviewPlanMapper.updateScore(dailyReviewPlan.getId(),score);

    }
    /**
     * 更改当前阶段
     * @param reviewButtonDTO
     */
    private void UpdateEbbinghausPlanCurrentStage(ReviewButtonDTO reviewButtonDTO){
        UpdateWrapper<EbbinghausPlan> updateWrapper = new UpdateWrapper<>();
        updateWrapper.lambda()
                .setSql("current_stage = current_stage + 1")
                .set(EbbinghausPlan::getUpdatedAt, LocalDate.now())
                .eq(EbbinghausPlan::getMemoryItemId, reviewButtonDTO.getMemoryItemId());
        ebbinghausPlanMapper.update(null,updateWrapper);
    }
    /**
     * 删除redis 将该复习项改成完成
     * @param userId
     * @param reviewButtonDTO
     */
    private void UpdateRedisAndDailyReviewPlan(Long userId, ReviewButtonDTO reviewButtonDTO){
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
        if (cached != null) {
            redisTemplate.delete(key);
        }
        dailyReviewPlanMapper.updateIsCompletedByMemoryItemId(reviewButtonDTO.getMemoryItemId());
}


    /**
     * 删除按钮
     * @param memoryItemId
     * @param status
     */
    @Transactional
    public void changeStatus(Long memoryItemId, Integer status) {
        memoryItemMapper.updateStaxtus(memoryItemId, status);
        Long userId = getUserIdBySaToken();

        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);

        if (cached != null) {
            redisTemplate.delete(key);
        }
        if(status == 0){
            ebbinghausPlanMapper.deleteByMemoryItemId(memoryItemId);
//            dailyReviewPlanMapper.updateIsCompletedByMemoryItemId(memoryItemId);
            dailyReviewPlanMapper.deleteByMemoryItemId(memoryItemId);
        }else {
            MemoryItem memoryItem = memoryItemMapper.selectById(memoryItemId);
            Long CurveId = memoryCurveMapper.getIdByUserId(userId);
            EbbinghausPlan ebbinghausPlan = new EbbinghausPlan();
            ebbinghausPlan.setUserId(userId);
            ebbinghausPlan.setMemoryItemId(memoryItemId);
            ebbinghausPlan.setCategoryId(memoryItem.getCategoryId());
            ebbinghausPlan.setCurveId(CurveId);
            ebbinghausPlan.setFirstReviewDate(LocalDate.now());
            EbbinghausPlanBO ebbinghausPlanBO = getReviewDatesAndTotalStagesAnd(LocalDate.now(), CurveId);
            ebbinghausPlan.setReviewDates(ebbinghausPlanBO.getReviewDates());
            ebbinghausPlan.setTotalStages(ebbinghausPlanBO.getTotalStages());
            ebbinghausPlan.setCurrentStage(0);
            ebbinghausPlan.setCreatedAt(LocalDateTime.now());
            ebbinghausPlan.setUpdatedAt(LocalDateTime.now());
            ebbinghausPlanMapper.insert(ebbinghausPlan);
            insertDailyReview(ebbinghausPlan);
        }
    }
    private void insertDailyReview(EbbinghausPlan ebbinghausPlan) {
        DailyReviewPlan dailyReviewPlan = new DailyReviewPlan();
        Long userId = ebbinghausPlan.getUserId();
        Long memoryItemId = ebbinghausPlan.getMemoryItemId();
        Long categoryId = ebbinghausPlan.getCategoryId();
        Integer currentStage = 1;
        dailyReviewPlan.setUserId(userId);
        dailyReviewPlan.setMemoryItemId(memoryItemId);
        dailyReviewPlan.setCategoryId(categoryId);
        dailyReviewPlan.setReviewDate(LocalDate.now());
        dailyReviewPlan.setReviewStage(currentStage);
        dailyReviewPlan.setCreatedAt(LocalDateTime.now());
        dailyReviewPlan.setUpdatedAt(LocalDateTime.now());
        dailyReviewPlanMapper.insert(dailyReviewPlan);
    }
    /**
     * 获取reviewDates和totalStages
     * @param firstReviewDate
     * @return
     */
    private EbbinghausPlanBO getReviewDatesAndTotalStagesAnd(LocalDate firstReviewDate, Long curveId) {
        EbbinghausPlanBO ebbinghausPlanBO = new EbbinghausPlanBO();
        MemoryCurve memoryCurve = memoryCurveMapper.selectById(curveId);
        ebbinghausPlanBO.setTotalStages(memoryCurve.getTotalStages());
        String rewDates = firstReviewDate.format(DateTimeFormatter.ofPattern("yyyy-MM-dd")) + ",";
        String[] days = memoryCurve.getIntervalTime().split(",");
        for (int i = 1; i < days.length; i++) {
            rewDates += firstReviewDate.plusDays(Integer.parseInt(days[i])-1).format(DateTimeFormatter.ofPattern("yyyy-MM-dd")) + ",";
        }
        ebbinghausPlanBO.setReviewDates(rewDates);
        return ebbinghausPlanBO;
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


