package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.entity.DailyReviewPlan;
import cn.zoom.ebh.entity.EbbinghausPlan;
import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.DailyReviewPlanMapper;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.mapper.MemoryItemMapper;
import cn.zoom.ebh.service.EbbinghausPlanService;
import cn.zoom.ebh.vo.ReviewVO;
import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.conditions.update.LambdaUpdateChainWrapper;
import com.baomidou.mybatisplus.extension.conditions.update.UpdateChainWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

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
     * @param memoryItemId
     */
    @Transactional
    public void remember(Long memoryItemId) {
        Long userId = getUserIdBySaToken();
        DailyReviewPlan dailyReviewPlan = dailyReviewPlanMapper.getIsCompletedByMemoryItemId(memoryItemId, LocalDate.now());
        if (dailyReviewPlan.getIsCompleted() == false) {
            String key = RedisConstants.USER_DAILY_KEY + userId;
            UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
            if (cached != null) {
                cached.setReviewNums(cached.getReviewNums() - 1);
            }
            dailyReviewPlanMapper.updateIsCompletedByMemoryItemId(memoryItemId);
        }
        UpdateWrapper<EbbinghausPlan> updateWrapper = new UpdateWrapper<>();
        updateWrapper.lambda()
                .setSql("current_stage = current_stage + 1")
                .set(EbbinghausPlan::getUpdatedAt, LocalDate.now())
                .eq(EbbinghausPlan::getMemoryItemId, memoryItemId);
        ebbinghausPlanMapper.update(null,updateWrapper);
    }

    /**
     * 不记得按钮
     * @param memoryItemId
     */
    public void UnRemember(Long memoryItemId) {
        Long userId = getUserIdBySaToken();
        UpdateWrapper<EbbinghausPlan> updateWrapper = new UpdateWrapper<>();
        DailyReviewPlan dailyReviewPlan = dailyReviewPlanMapper.getIsCompletedByMemoryItemId(memoryItemId, LocalDate.now());
        if (dailyReviewPlan.getIsCompleted() == false) {
            String key = RedisConstants.USER_DAILY_KEY + userId;
            UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
            if (cached != null) {
                cached.setReviewNums(cached.getReviewNums() - 1);
            }
            dailyReviewPlanMapper.updateIsCompletedByMemoryItemId(memoryItemId);
            updateWrapper.lambda()
                    .set(EbbinghausPlan::getUpdatedAt, LocalDate.now())
                    .eq(EbbinghausPlan::getMemoryItemId, memoryItemId);
            ebbinghausPlanMapper.update(null,updateWrapper);
            return;
        }
        updateWrapper.lambda()
                .setSql("current_stage = current_stage - 1")
                .eq(EbbinghausPlan::getMemoryItemId, memoryItemId);
        ebbinghausPlanMapper.update(null,updateWrapper);
    }

    /**
     * 删除按钮
     * @param memoryItemId
     * @param status
     */
    @Transactional
    public void changeStatus(Long memoryItemId, Integer status) {
        memoryItemMapper.updateStaxtus(memoryItemId, status);
        dailyReviewPlanMapper.updateIsCompletedByMemoryItemId(memoryItemId);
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


