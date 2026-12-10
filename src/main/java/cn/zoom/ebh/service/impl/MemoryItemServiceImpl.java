package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.EbbinghausPlanBO;
import cn.zoom.ebh.bo.MemoryItemsBO;
import cn.zoom.ebh.bo.MemoryItemsListBO;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.*;
import cn.zoom.ebh.entity.*;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.*;
import cn.zoom.ebh.service.CurvesService;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.vo.*;
import jakarta.annotation.Resource;
import org.springframework.beans.BeanUtils;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * 记忆内容服务实现类
 */
@Service
public class MemoryItemServiceImpl implements MemoryItemService {
    @Resource
    private MemoryItemMapper memoryItemMapper;
    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;
    @Resource
    private MemoryCategoriesItemsMapper memoryCategoriesItemsMapper;
    @Resource
    private MemoryCurveMapper memoryCurveMapper;
    @Resource
    private RedisTemplate redisTemplate;
    @Resource
    private DailyReviewPlanMapper dailyReviewPlanMapper;
    @Resource
    private MemoryCategoryMapper memoryCategoryMapper;

    /**
     * 规划记忆按钮
     * @param planMemoriesDTO
     */
    @Transactional
    public void PlanMemories(PlanMemoriesDTO planMemoriesDTO) {
        Long userId = getUserIdBySaToken();
        Integer ReviewNums = 0;
        HashMap<Long, List<Long>> categoryIdAndMemoryItemIds = planMemoriesDTO.getCategoryIdAndMemoryItemIds();
        for (Map.Entry<Long, List<Long>> longListEntry : categoryIdAndMemoryItemIds.entrySet()) {
            Long categoryId = longListEntry.getKey();
            List<Long> memoryItemIds = longListEntry.getValue();
            for (Long memoryItemId : memoryItemIds) {
                ReviewNums += 1;
                // 更改状态
                memoryItemMapper.updateStaxtus(memoryItemId, 1);
                // 添加计划表Ebbinghaus_plans
                EbbinghausPlan ebbinghausPlan = new EbbinghausPlan();
                ebbinghausPlan.setUserId(userId);
                ebbinghausPlan.setMemoryItemId(memoryItemId);
                ebbinghausPlan.setCategoryId(categoryId);
                ebbinghausPlan.setCurveId(planMemoriesDTO.getCurveId());
                ebbinghausPlan.setFirstReviewDate(LocalDate.now());
                EbbinghausPlanBO ebbinghausPlanBO = getReviewDatesAndTotalStagesAnd(LocalDate.now(), planMemoriesDTO.getCurveId());
                ebbinghausPlan.setReviewDates(ebbinghausPlanBO.getReviewDates());
                ebbinghausPlan.setTotalStages(ebbinghausPlanBO.getTotalStages());
                ebbinghausPlan.setCurrentStage(0);
                ebbinghausPlan.setCreatedAt(LocalDateTime.now());
                ebbinghausPlan.setUpdatedAt(LocalDateTime.now());
                ebbinghausPlanMapper.insert(ebbinghausPlan);
                // 添加计划表Daily_review_plans
                DailyReviewPlan dailyReviewPlan = new DailyReviewPlan();
                dailyReviewPlan.setUserId(userId);
                dailyReviewPlan.setMemoryItemId(memoryItemId);
                dailyReviewPlan.setCategoryId(categoryId);
                dailyReviewPlan.setReviewStage(1);
                dailyReviewPlan.setCreatedAt(LocalDateTime.now());
                dailyReviewPlan.setUpdatedAt(LocalDateTime.now());
                dailyReviewPlan.setReviewDate(LocalDate.now());
                dailyReviewPlan.setIsCompleted(false);
                dailyReviewPlanMapper.insert(dailyReviewPlan);
            }
        }
        // 更新redis
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
        if (cached != null) {
            cached.setPlanedNums(cached.getPlanedNums() + ReviewNums);
            cached.setReviewNums(cached.getReviewNums() + ReviewNums);
            redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
        }
        String key2 = RedisConstants.MEMORY_NUM + userId;
        Integer cached2 = (Integer) redisTemplate.opsForValue().get(key2);
        if (cached2 != null) {
            redisTemplate.opsForValue().set(key2, cached2 + ReviewNums, 5, TimeUnit.MINUTES);
        }

    }

    /**
     * 内容管理页面删除键
     * @param deleteMemoryItemsButton
     */
    @Transactional
    public void deleteCategoryIdAndMemoryItemIds(DeleteMemoryItemsButton deleteMemoryItemsButton) {
        for (Map.Entry<String, List<String>> longListEntry : deleteMemoryItemsButton.getCategoryIdAndMemoryItemIds().entrySet()) {
            List<String> memoryItemIds = longListEntry.getValue();
            if(memoryItemIds.size() > 0 && !memoryItemIds.isEmpty()){
                List<Long> collect = memoryItemIds.stream().map(Long::parseLong).collect(Collectors.toList());
                DeleteMemoryItemsDTO deleteMemoryItemsDTO = new DeleteMemoryItemsDTO();
                deleteMemoryItemsDTO.setMemoryItemIds(collect);
                deleteMemoryItemsDTO.setHasReviewPlan(deleteMemoryItemsButton.getHasReviewPlan());
                deleteMemoryItems(deleteMemoryItemsDTO);
            }
        }
    }

    /**
     * 批量停止记忆
     * @param batchStopMemoryItemsDTO
     */
    @Transactional
    public void batchStopMemoryItems(BatchStopMemoryItemsDTO batchStopMemoryItemsDTO) {
        Long userId = getUserIdBySaToken();
        for (Map.Entry<String, List<String>> longListEntry : batchStopMemoryItemsDTO.getCategoryIdAndMemoryItemIds().entrySet()) {
            List<String> memoryItemIds = longListEntry.getValue();
            if(memoryItemIds.size() > 0 && !memoryItemIds.isEmpty()){
                List<Long> collect = memoryItemIds.stream().map(Long::parseLong).collect(Collectors.toList());
                // 批量更新状态
                memoryItemMapper.updateStatusBatch(collect);
                // 批量删除关联计划
                ebbinghausPlanMapper.deleteByMemoryItemIds(collect);
                // 批量删除复习表
                dailyReviewPlanMapper.deleteByMemoryItemIds(collect);
            }
            // 更新redis
            String key = RedisConstants.USER_DAILY_KEY + userId;
            UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
            if (cached != null) {
                redisTemplate.delete(key);
            }
        }
    }

    /**
     * 添加记忆内容
     * @param memoryItemDTO
     */
    @Transactional
    public void AddMemoryItems(MemoryItemDTO memoryItemDTO) {
        addMemoryItem(getUserIdBySaToken(), memoryItemDTO, LocalDate.now());
    }

    @Override
    @Transactional
    public Long addMemoryItem(Long userId, MemoryItemDTO memoryItemDTO, LocalDate today) {
        // 插入记忆内容memory_items表
        MemoryItem memoryItem = new MemoryItem();
        memoryItem.setUserId(userId);
        memoryItem.setCategoryId(memoryItemDTO.getCategoryId());
        memoryItem.setContent(memoryItemDTO.getContent());
        memoryItem.setHint(memoryItemDTO.getHint());
        memoryItem.setTitle(memoryItemDTO.getTitle());
        memoryItem.setCreatedAt(memoryItemDTO.getCreatedAt());
        memoryItem.setUpdatedAt(today);
        memoryItem.setStatus(1); // 1为启用，0为禁用
//        long timeId = getCurrentTimeStamp();
//        memoryItem.setId(timeId);
        memoryItemMapper.insertGetId(memoryItem);
        // 拿到主键id
        Long timeId = memoryItem.getId();
//        memoryItemMapper.insert(memoryItem);
        // 插入记忆内容分类memory_categories_items
        MemoryCategoriesItems memoryCategoriesItems = new MemoryCategoriesItems();
        memoryCategoriesItems.setUserId(userId);
        memoryCategoriesItems.setCategoryId(memoryItemDTO.getCategoryId());
        memoryCategoriesItems.setItemsId(timeId);
        memoryCategoriesItemsMapper.insert(memoryCategoriesItems);
        // 添加计划表Ebbinghaus_plans
        EbbinghausPlan ebbinghausPlan = new EbbinghausPlan();
        ebbinghausPlan.setUserId(userId);
        ebbinghausPlan.setMemoryItemId(timeId);
        ebbinghausPlan.setCurveId(memoryItemDTO.getCurveId());
        ebbinghausPlan.setCategoryId(memoryItemDTO.getCategoryId());
        ebbinghausPlan.setFirstReviewDate(memoryItemDTO.getCreatedAt());
        ebbinghausPlan.setCreatedAt(LocalDateTime.now());
        ebbinghausPlan.setUpdatedAt(LocalDateTime.now());
        if(memoryItemDTO.getCreatedAt().isAfter(today)){
            ebbinghausPlan.setFirstReviewDate(memoryItemDTO.getCreatedAt());
            ebbinghausPlan.setCurrentStage(0);
        }else {
            ebbinghausPlan.setFirstReviewDate(today);
            ebbinghausPlan.setCurrentStage(1);
        }
        // 判断今天需不需要复习
        if (Boolean.TRUE.equals(memoryItemDTO.getNeedReview()) && memoryItemDTO.getCreatedAt().equals(today)) {
            ebbinghausPlan.setCurrentStage(0);
            DailyReviewPlan dailyReviewPlan = new DailyReviewPlan();
            dailyReviewPlan.setUserId(userId);
            dailyReviewPlan.setMemoryItemId(timeId);
            dailyReviewPlan.setCategoryId(memoryItemDTO.getCategoryId());
            dailyReviewPlan.setReviewStage(1);
            dailyReviewPlan.setCreatedAt(LocalDateTime.now());
            dailyReviewPlan.setUpdatedAt(LocalDateTime.now());
            dailyReviewPlan.setReviewDate(today);
            dailyReviewPlan.setIsCompleted(false);
            dailyReviewPlanMapper.insert(dailyReviewPlan);
            // 更新redis
            String key = RedisConstants.USER_DAILY_KEY + userId;
            UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
            if (cached != null) {
                cached.setReviewNums(cached.getReviewNums() + 1);
                redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
            }
        }
        LocalDate FirstReviewDate = ebbinghausPlan.getFirstReviewDate();
        EbbinghausPlanBO ebbinghausPlanBO = getReviewDatesAndTotalStagesAnd(FirstReviewDate, memoryItemDTO.getCurveId());
        ebbinghausPlan.setReviewDates(ebbinghausPlanBO.getReviewDates());
        ebbinghausPlan.setTotalStages(ebbinghausPlanBO.getTotalStages());
        ebbinghausPlanMapper.insert(ebbinghausPlan);
        // 更新redis
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
        if (cached != null) {
            cached.setPlanedNums(cached.getPlanedNums() + 1);
            redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
        }
        return timeId;
    }

    /**
     * 获取记忆内容列表
     * @return
     */
    public List<MemoryItemsListVO> getMemoryItems(Long categoryId) {
        Long userId = getUserIdBySaToken();
        List<MemoryItemsListVO> memoryItemsListVOS = new ArrayList<>();
        List<MemoryItem> memoryItems = memoryItemMapper.selectByIdAndCategoryId(userId, categoryId);
        for (MemoryItem memoryItem : memoryItems) {
            MemoryItemsListVO memoryItemsListVO = new MemoryItemsListVO();
            memoryItemsListVO.setTitle(memoryItem.getTitle());
            String string = Long.toString(memoryItem.getId());
            memoryItemsListVO.setMemoryItemId(string);
            memoryItemsListVO.setStatus(memoryItem.getStatus());
            memoryItemsListVO.setCreatedAt(memoryItem.getCreatedAt());
            MemoryItemsListBO memoryItemsListBO = ebbinghausPlanMapper.getCurrentStageAndTotalStages(userId, memoryItem.getId());
            if (memoryItemsListBO == null){
                memoryItemsListVOS.add(memoryItemsListVO);
                continue;
            }
            memoryItemsListVO.setCurrentStage(memoryItemsListBO.getCurrentStage());
            memoryItemsListVO.setTotalStages(memoryItemsListBO.getTotalStages());
            memoryItemsListVOS.add(memoryItemsListVO);
        }
        return memoryItemsListVOS;
    }

    /**
     * 搜索记忆内容
     * @param
     * @return
     */
    public List<MemoryItemsListVO> searchMemoryItem(SearchMemoryItemDTO searchMemoryItemDTO) {
        Long userId = getUserIdBySaToken();
        List<MemoryItemsListVO> memoryItemsListVOS = new ArrayList<>();
        List<MemoryItem> memoryItems = memoryItemMapper.selectByIdAndCategoryIdLikeName(userId, searchMemoryItemDTO.getCategoryId(), searchMemoryItemDTO.getKeyword());
        for (MemoryItem memoryItem : memoryItems) {
            MemoryItemsListVO memoryItemsListVO = new MemoryItemsListVO();
            memoryItemsListVO.setTitle(memoryItem.getTitle());
            String string = Long.toString(memoryItem.getId());
            memoryItemsListVO.setMemoryItemId(string);
            memoryItemsListVO.setCreatedAt(memoryItem.getCreatedAt());
            MemoryItemsListBO memoryItemsListBO = ebbinghausPlanMapper.getCurrentStageAndTotalStages(userId, memoryItem.getId());
            memoryItemsListVO.setCurrentStage(memoryItemsListBO.getCurrentStage());
            memoryItemsListVO.setTotalStages(memoryItemsListBO.getTotalStages());
            memoryItemsListVOS.add(memoryItemsListVO);
        }
        return memoryItemsListVOS;
    }

    /**
     * 获取记忆内容详情
     * @param memoryItemId
     * @return
     */
    public MemoryItemVO getMemoryDetailsItems(Long memoryItemId) {
        MemoryItem memoryItem = memoryItemMapper.selectById(memoryItemId);
        MemoryItemVO memoryItemVO = new MemoryItemVO();
        memoryItemVO.setHint(memoryItem.getHint());
        // TODO: 届时内容会有文字和图片 应该可以在JS中完成正确渲染
        memoryItemVO.setContent(memoryItem.getContent());
        return memoryItemVO;
    }

    /**
     * 修改记忆内容状态
     * @param memoryItemId
     * @param status
     */
    @Transactional
    public void changeStatus(Long memoryItemId, Integer status) {
       memoryItemMapper.updateStaxtus(memoryItemId, status);
       if(status == 0){
           ebbinghausPlanMapper.deleteByMemoryItemId(memoryItemId);
       }
    }

    /**
     * 删除记忆内容
     * @param memoryItemId
     */
    @Transactional
    public void deleteMemoryItem(Long memoryItemId) {
        ebbinghausPlanMapper.deleteByMemoryItemId(memoryItemId);
        memoryCategoriesItemsMapper.deleteByMemoryItemId(memoryItemId);
        memoryItemMapper.deleteById(memoryItemId);
    }

    /**
     * 修改记忆内容详情
     * @param editMemoryItemDTO
     */
    public void editMemoryDetailsItem(EditMemoryItemDTO editMemoryItemDTO) {
        memoryItemMapper.updateMemoryDetailsItemById(editMemoryItemDTO);
    }
    /**
     * 批量删除记忆内容
     * @param deleteMemoryItemsDTO
     */
    @Transactional
    public void deleteMemoryItems(DeleteMemoryItemsDTO deleteMemoryItemsDTO) {
        for (Long memoryItemId : deleteMemoryItemsDTO.getMemoryItemIds()) {
            memoryCategoriesItemsMapper.deleteByMemoryItemId(memoryItemId);
            memoryItemMapper.deleteById(memoryItemId);
            if (deleteMemoryItemsDTO.getHasReviewPlan() == true){
                ebbinghausPlanMapper.deleteByMemoryItemId(memoryItemId);
            }
        }
    }

    @Transactional
    public void batchAddMemoryItems(List<MemoryItemsDTO> memoryItemsDTO) {
        Long userId = getUserIdBySaToken();
        Integer memoryItemCount = 0;
//        List<MemoryItemsBO> memoryItemsBOList = new ArrayList<>();
        for (MemoryItemsDTO itemsDTO : memoryItemsDTO) {
            MemoryItemsBO memoryItemsBO = new MemoryItemsBO();
            BeanUtils.copyProperties(itemsDTO, memoryItemsBO);
//            long timeId = getCurrentTimeStamp();
//            memoryItemsBO.setId(timeId);
//            memoryItemsBOList.add(memoryItemsBO);
            memoryItemMapper.addMemoryItems(memoryItemsBO,userId);
            Long ItemId = memoryItemsBO.getId();
            memoryCategoriesItemsMapper.addMemoryItem(memoryItemsBO,userId, ItemId);
            memoryItemCount = memoryItemCount + 1;
        }
//        memoryItemMapper.batchAddMemoryItems(memoryItemsBOList,userId);
//        memoryCategoriesItemsMapper.batchAddMemoryItems(memoryItemsBOList,userId);
        // 更新redis
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);
        if (cached != null) {
            cached.setPlanedNums(cached.getPlanedNums() + memoryItemCount);
            redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
        }
    }

    /**
     * 获取内容管理
     * @return
     */
    public ContentManageVO getContentManage() {
        Long userId = getUserIdBySaToken();
        ContentManageVO contentManageVO = new ContentManageVO();
        List<MemoryItem> memoryItems = memoryItemMapper.getAllMemoryItem(userId);
        if (memoryItems == null){
            return contentManageVO;
        }
        Integer unSelectItemNums = 0;
        Integer selectItemNums = 0;
        HashMap<Long, ContentManageCategoryVO> unSelectCategoryMap = new HashMap<>();
        HashMap<Long, ContentManageCategoryVO> SelectCategoryMap = new HashMap<>();
        for (MemoryItem memoryItem : memoryItems){
            if (memoryItem.getStatus() == 1){
                selectItemNums = selectItemNums + 1;
                putMap(SelectCategoryMap, memoryItem);
            }else {
                unSelectItemNums = unSelectItemNums + 1;
                putMap(unSelectCategoryMap, memoryItem);
            }
        }
        contentManageVO.setUnSelectItemNums(unSelectItemNums);
        contentManageVO.setSelectItemNums(selectItemNums);
        contentManageVO.setUnSelectCategoryMap(unSelectCategoryMap);
        contentManageVO.setSelectCategoryMap(SelectCategoryMap);
        return contentManageVO;
    }


    private void putMap(HashMap<Long, ContentManageCategoryVO> map, MemoryItem memoryItem){
        if(!map.containsKey(memoryItem.getCategoryId())){
            // 创建分类 并添加内容
            ContentManageCategoryVO contentManageCategoryVO = new ContentManageCategoryVO();
            contentManageCategoryVO.setCategoryId(memoryItem.getCategoryId());
            contentManageCategoryVO.setName(memoryCategoryMapper.getCategoryNameById(memoryItem.getCategoryId()));
            contentManageCategoryVO.setItemNums(1);
            List<ContentManageItemVO> contentManageItemVOS = new ArrayList<>();
            ContentManageItemVO contentManageItemVO = new ContentManageItemVO();
            contentManageItemVO.setItemId(String.valueOf(memoryItem.getId()));
            contentManageItemVO.setItemTitle(memoryItem.getTitle());
            contentManageItemVOS.add(contentManageItemVO);
            contentManageCategoryVO.setItems(contentManageItemVOS);
            map.put(memoryItem.getCategoryId(),contentManageCategoryVO);
        }else{
            // 添加内容数量，添加内容
            ContentManageCategoryVO contentManageCategoryVO = map.get(memoryItem.getCategoryId());
            contentManageCategoryVO.setItemNums(contentManageCategoryVO.getItemNums() + 1);
            ContentManageItemVO contentManageItemVO = new ContentManageItemVO();
            contentManageItemVO.setItemId(String.valueOf(memoryItem.getId()));
            contentManageItemVO.setItemTitle(memoryItem.getTitle());
            List<ContentManageItemVO> items = contentManageCategoryVO.getItems();
            items.add(contentManageItemVO);
            contentManageCategoryVO.setItems(items);
            map.put(memoryItem.getCategoryId(),contentManageCategoryVO);
        }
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

    /**
     * 获取当前时间戳（年月日时分秒），返回数字类型
     * @return 格式为 yyyyMMddHHmmss 的长整数（如20251021145630）
     */
    private Long getCurrentTimeStamp() {
        LocalDateTime now = LocalDateTime.now();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
        String timeStr = now.format(formatter);

        // 2. 将时间字符串转为Long（14位数值，确保不溢出）
        long timeVal = Long.parseLong(timeStr);

        // 3. 生成4位随机数（0-9999，含边界）
        // 4位随机数：确保拼接后总长度18位，不超过Long最大值
        long randomNum = ThreadLocalRandom.current().nextLong(10000); // 0~9999

        // 4. 拼接：时间值 * 10000（左移4位） + 随机数
        long result = timeVal * 10000 + randomNum;
        return result;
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






