package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.CategoryBO;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.*;
import cn.zoom.ebh.entity.*;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.*;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.vo.*;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
    @Resource
    private UserMapper userMapper;
    @Resource
    private MemoryItemMapper memoryItemMapper;
    @Resource
    private MemoryItemService memoryItemService;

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
        addCategory(getUserIdBySaToken(), categoryDTO);
    }

    @Override
    public Long addCategory(Long userId, CategoryDTO categoryDTO) {
        MemoryCategory memoryCategory = new MemoryCategory();
        memoryCategory.setUserId(userId);
        memoryCategory.setName(categoryDTO.getName());
        memoryCategory.setIconUrl(categoryDTO.getIconUrl());
        memoryCategory.setCreatedAt(LocalDateTime.now());
        memoryCategory.setUpdatedAt(LocalDateTime.now());
        memoryCategory.setIsOriginal(1);
        memoryCategory.setDetails(categoryDTO.getDetails());
        memoryCategoryMapper.insert(memoryCategory);
        return memoryCategory.getId();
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

    public List<AllMemoryCategoryVO> searchAllCategory(String keyword) {
        // sql:根据分类名加分类详情去查分类表
        List<MemoryCategory> memoryCategoryList = memoryCategoryMapper.searchAllCategory(keyword);
        if (memoryCategoryList == null && memoryCategoryList.isEmpty()){
            return null;
        }
        List<AllMemoryCategoryVO> allMemoryCategoryVOS = new ArrayList<>();
        for (MemoryCategory memoryCategory : memoryCategoryList) {
            AllMemoryCategoryVO allMemoryCategoryVO = new AllMemoryCategoryVO();
            allMemoryCategoryVO.setCollectionNum(memoryCategory.getCollectionNum());
            allMemoryCategoryVO.setDetails(memoryCategory.getDetails());
            allMemoryCategoryVO.setId(memoryCategory.getId());
            allMemoryCategoryVO.setName(memoryCategory.getName());
            Long userId = memoryCategory.getUserId();
            String userName = userMapper.getUserNameById(userId);
            allMemoryCategoryVO.setUserName(userName);
            allMemoryCategoryVOS.add(allMemoryCategoryVO);
        }

        return allMemoryCategoryVOS;
    }

    /**
     * 获取分类详情
     * @param categoryId
     * @return
     */
    public TureCategoryDetailsVO getCategoryDetail(Long categoryId) {
        List<CategoryDetailsVO> categoryDetailVOList = memoryItemMapper.getAllMemoryItemByCategoryId(categoryId);
        TureCategoryDetailsVO categoryDetailVO = new TureCategoryDetailsVO();
        categoryDetailVO.setCategoryDetailsVOList(categoryDetailVOList);
        MemoryCategory memoryCategory = memoryCategoryMapper.selectById(categoryId);
        categoryDetailVO.setName(memoryCategory.getName());
        categoryDetailVO.setCollectionNum(memoryCategory.getCollectionNum());
        categoryDetailVO.setDetails(memoryCategory.getDetails());
        return categoryDetailVO;
    }

    @Transactional
    public Result addOtherCategory(Long categoryId) throws Exception {
        MemoryCategory memoryCategory1 = memoryCategoryMapper.selectById(categoryId);
        memoryCategoryMapper.updateCollectionNum(categoryId);
        Long userId = getUserIdBySaToken();
        MemoryCategory memoryCategory = new MemoryCategory();
        memoryCategory.setUserId(userId);
        memoryCategory.setName(memoryCategory1.getName());
        memoryCategory.setIconUrl(memoryCategory1.getIconUrl());
        memoryCategory.setCreatedAt(LocalDateTime.now());
        memoryCategory.setUpdatedAt(LocalDateTime.now());
        memoryCategory.setIsOriginal(0);
        memoryCategory.setDetails(memoryCategory1.getDetails());
        // 添加分类
        memoryCategoryMapper.insertMemoryCategory(memoryCategory);
        Long categoryMapperId = memoryCategory.getId();
        // 拿到原创categoryId对应的所有memoryItem
        List<MemoryItem> memoryItemList = memoryItemMapper.selectAllMemoryItemByCategoryId(categoryId);
        if(memoryItemList == null || memoryItemList.size() == 0){
            return Result.error("该分类下的没有记忆内容");
        }
        List<MemoryItemsDTO> memoryItemsDTOList = new ArrayList<>();
        for (MemoryItem memoryItem : memoryItemList) {
            MemoryItemsDTO memoryItemsDTO = new MemoryItemsDTO();
            memoryItemsDTO.setCategoryId(categoryMapperId);
            memoryItemsDTO.setContent(memoryItem.getContent());
            memoryItemsDTO.setHint(memoryItem.getHint());
            memoryItemsDTO.setTitle(memoryItem.getTitle());
            memoryItemsDTOList.add(memoryItemsDTO);
        }
        // 批量添加
        memoryItemService.batchAddMemoryItems(memoryItemsDTOList);
        return Result.success();
    }

    public void updateCategory(UpdateCategoryDTO updateCategoryDTO) {
        memoryCategoryMapper.updateCategory(updateCategoryDTO);
    }

    public Result<EditCategoryDetailVO> getEditCategoryDetail(Long categoryId) {
        MemoryCategory memoryCategory = memoryCategoryMapper.selectById(categoryId);
        EditCategoryDetailVO editCategoryDetailVO = new EditCategoryDetailVO();
        editCategoryDetailVO.setName(memoryCategory.getName());
        editCategoryDetailVO.setDetails(memoryCategory.getDetails());
        editCategoryDetailVO.setIconUrl(memoryCategory.getIconUrl());
        return Result.success(editCategoryDetailVO);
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
