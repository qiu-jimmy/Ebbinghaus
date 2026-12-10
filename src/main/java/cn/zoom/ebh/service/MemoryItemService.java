package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.*;
import cn.zoom.ebh.vo.ContentManageVO;
import cn.zoom.ebh.vo.MemoryItemVO;
import cn.zoom.ebh.vo.MemoryItemsListVO;

import java.util.HashMap;
import java.util.List;
import java.time.LocalDate;

/**
 * 记忆内容服务接口
 */
public interface MemoryItemService {
    /**
     * 添加记忆内容
     * @param memoryItem
     */
    void AddMemoryItems(MemoryItemDTO memoryItem);
    Long addMemoryItem(Long userId, MemoryItemDTO memoryItem, LocalDate today);

    /**
     * 获取记忆内容列表
     * @return
     */
    List<MemoryItemsListVO> getMemoryItems(Long categoryId);

    /**
     * 搜索记忆内容
     * @param
     * @return
     */
    List<MemoryItemsListVO> searchMemoryItem(SearchMemoryItemDTO searchMemoryItemDTO);

    /**
     * 获取记忆内容详情
     * @param memoryItemId
     * @return
     */
    MemoryItemVO getMemoryDetailsItems(Long memoryItemId);

    /**
     * 修改记忆内容状态
     * @param memoryItemId
     * @param status
     */
    void changeStatus(Long memoryItemId, Integer status);

    /**
     * 删除记忆内容
     * @param memoryItemId
     */
    void deleteMemoryItem(Long memoryItemId);

    /**
     * 修改记忆内容
     * @param editMemoryItemDTO
     */
    void editMemoryDetailsItem(EditMemoryItemDTO editMemoryItemDTO);

    /**
     * 批量删除记忆内容
     * @param deleteMemoryItemsDTO
     */
    void deleteMemoryItems(DeleteMemoryItemsDTO deleteMemoryItemsDTO);

    /**
     * 批量添加记忆内容
     * @param memoryItemsDTO
     */
    void batchAddMemoryItems(List<MemoryItemsDTO> memoryItemsDTO);

    ContentManageVO getContentManage();

    /**
     * 计划记忆
     * @param planMemoriesDTO
     */
    void PlanMemories(PlanMemoriesDTO planMemoriesDTO);

    /**
     * 批量删除记忆内容
     * @param deleteMemoryItemsButton
     */
    void deleteCategoryIdAndMemoryItemIds(DeleteMemoryItemsButton deleteMemoryItemsButton);

    /**
     * 批量停止记忆
     * @param batchStopMemoryItemsDTO
     */
    void batchStopMemoryItems(BatchStopMemoryItemsDTO batchStopMemoryItemsDTO);
}






