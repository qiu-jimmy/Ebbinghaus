package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.CategoryBO;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.CategoryDTO;
import cn.zoom.ebh.entity.CheckInRecords;
import cn.zoom.ebh.entity.MemoryCategoriesItems;
import cn.zoom.ebh.entity.MemoryCategory;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.*;
import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.vo.MemoryCategoryVO;
import cn.zoom.ebh.vo.PlanMessageVO;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * @param
 * @return
 * @Date: 2025-10-18-14:57
 */
@Service
public class MemoryCategoryServiceImpl extends ServiceImpl<MemoryCategoryMapper, MemoryCategory> implements MemoryCategoryService {

    @Resource
    private MemoryCategoryMapper memoryCategoryMapper;
    @Resource
    private UserServiceImpl userServiceImpl;
    @Resource
    private DailyReviewPlanMapper dailyReviewPlanMapper;
    @Resource
    private MemoryCategoriesItemsMapper memoryCategoriesItemsMapper;
    @Resource
    private RedisTemplate<String, Object> redisTemplate;
    @Resource
    private CheckInRecordsMapper checkInRecordsMapper;


    /**
     * 获取记忆内容分类列表
     * @return
     */
    public List<MemoryCategoryVO> getCategoryList() {
        Long userId = getUserIdBySaToken();
        List<MemoryCategoryVO> memoryCategoryVOList = new ArrayList<>();
        List<MemoryCategory> memoryCategoryList = memoryCategoryMapper.getCategoryList(userId);

        for (MemoryCategory memoryCategory : memoryCategoryList) {
            MemoryCategoryVO memoryCategoryVO = new MemoryCategoryVO();
            memoryCategoryVO.setId(memoryCategory.getId());
            memoryCategoryVO.setName(memoryCategory.getName());
            memoryCategoryVO.setIconUrl(memoryCategory.getIconUrl());

            CategoryBO planCountAndCollectNum = gatPlansByUserIdAndCategoryId(userId, memoryCategory.getId());
            // 待复习数量
            Integer reviewNum = planCountAndCollectNum.getReviewNum();
            // 已收藏数量
            Integer collectNum = planCountAndCollectNum.getCollectNum();
            memoryCategoryVO.setReviewNum(reviewNum);
            memoryCategoryVO.setCollectNum(collectNum);
            memoryCategoryVOList.add(memoryCategoryVO);
        }

        return memoryCategoryVOList;
    }

    private CategoryBO gatPlansByUserIdAndCategoryId(Long userId, Long categoryId) {
        String key = RedisConstants.USER_CATEGORY_KEY + userId + categoryId;
        CategoryBO cached = (CategoryBO) redisTemplate.opsForValue().get(key);
        if (cached == null) {
        // 待复习数量
        Integer planCount = dailyReviewPlanMapper.gatPlansByUserIdAndCategoryId(userId, LocalDate.now(), categoryId);
        Integer collectNum = memoryCategoriesItemsMapper.getCollectNum(userId, categoryId);
        CategoryBO categoryBO = new CategoryBO();
        categoryBO.setReviewNum(planCount);
        categoryBO.setCollectNum(collectNum);
        cached = categoryBO;
        redisTemplate.opsForValue().set(key, cached,30, TimeUnit.SECONDS);
        return cached;
    }
        return cached;
    }

    /**
     * 获取计划页面待复习，已规划数
     * @return
     */
    public PlanMessageVO getPlanMessage() {
        Long userId = getUserIdBySaToken();
        PlanMessageVO planMessageVO = new PlanMessageVO();
        UserHourNumsBO userHourNumsBO = userServiceImpl.getUserHourNumsFromCache(userId);
        BigDecimal studyTime = getStudyTime(userId);

        // 已规划数
        planMessageVO.setPlanedNums(userHourNumsBO.getPlanedNums());
        planMessageVO.setReviewNums(userHourNumsBO.getReviewNums());
        planMessageVO.setTodayTotalHours(studyTime);
        return planMessageVO;
    }

    private BigDecimal getStudyTime(Long userId){
        String key = RedisConstants.STUDY_TIME + userId;
        BigDecimal cached = (BigDecimal) redisTemplate.opsForValue().get(key);
        if (cached == null) {
            CheckInRecords checkInRecords = checkInRecordsMapper.getTime(userId);
            BigDecimal Time;
            if (checkInRecords != null){
                Time = checkInRecords.getStudyHours();
            }else {
                Time = BigDecimal.valueOf(0.0);
            }
            cached = Time;
            redisTemplate.opsForValue().set(key, cached, 6, TimeUnit.MINUTES);
        }
        return cached;
    }
    /**
     * 搜索记忆内容分类
     * @param keyword
     * @return
     */
    public List<MemoryCategoryVO> searchCategory(String keyword) {
        Long userId = getUserIdBySaToken();
        List<MemoryCategoryVO> memoryCategoryVOList = new ArrayList<>();
        List<MemoryCategory> memoryCategoryList = memoryCategoryMapper.getCategoryListLikeName(userId, keyword);
        if (memoryCategoryList == null && memoryCategoryList.size() == 0){
            return memoryCategoryVOList;
        }
        for (MemoryCategory memoryCategory : memoryCategoryList) {
            MemoryCategoryVO memoryCategoryVO = new MemoryCategoryVO();
            memoryCategoryVO.setId(memoryCategory.getId());
            memoryCategoryVO.setName(memoryCategory.getName());
            memoryCategoryVO.setIconUrl(memoryCategory.getIconUrl());

            CategoryBO planCountAndCollectNum = gatPlansByUserIdAndCategoryId(userId, memoryCategory.getId());
            // 待复习数量
            Integer reviewNum = planCountAndCollectNum.getReviewNum();
            // 已收藏数量
            Integer collectNum = planCountAndCollectNum.getCollectNum();
            memoryCategoryVO.setReviewNum(reviewNum);
            memoryCategoryVO.setCollectNum(collectNum);
            memoryCategoryVOList.add(memoryCategoryVO);
        }
        return memoryCategoryVOList;
    }

    /**
     * 添加记忆内容分类
     */
    public void addCategory(CategoryDTO categoryDTO) {
        Long userId = getUserIdBySaToken();
        MemoryCategory memoryCategory = new MemoryCategory();
        memoryCategory.setUserId(userId);
        memoryCategory.setName(categoryDTO.getName());
        memoryCategory.setIconUrl(categoryDTO.getIconUrl());
        memoryCategory.setCreatedAt(LocalDateTime.now());
        memoryCategory.setUpdatedAt(LocalDateTime.now());
        memoryCategoryMapper.insert(memoryCategory);

    }

    @Override
    public List<MemoryCategoriesItems> deleteCategory(Long deleteCategoryID) {
        Long userId = getUserIdBySaToken();
        List<MemoryCategoriesItems> memoryCategoriesItems = memoryCategoriesItemsMapper.selectByCaregoryId(userId,deleteCategoryID);
        if (memoryCategoriesItems != null && memoryCategoriesItems.size() > 0) {
            return memoryCategoriesItems;
        }
        memoryCategoryMapper.deleteById(deleteCategoryID);
        return memoryCategoriesItems;
    }

    /**
     * 批量删除
     * @param deleteCategoryIDs
     * @return
     */
    public List<MemoryCategoriesItems> deleteCategories(List<Long> deleteCategoryIDs) {
        Long userId = getUserIdBySaToken();
        for(Long deleteCategoryID: deleteCategoryIDs){
            List<MemoryCategoriesItems> memoryCategoriesItems = memoryCategoriesItemsMapper.selectByCaregoryId(userId,deleteCategoryID);
            if (memoryCategoriesItems != null && memoryCategoriesItems.size() > 0) {
                return memoryCategoriesItems;
            }
            memoryCategoryMapper.deleteById(deleteCategoryID);
        }
        return new ArrayList<>();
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
