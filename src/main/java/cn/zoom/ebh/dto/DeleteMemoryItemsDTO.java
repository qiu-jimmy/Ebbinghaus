package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-11-11-15:43
 */
@Data
public class DeleteMemoryItemsDTO implements Serializable {
    // 删除的记忆内容ID列表
    private List<Long> memoryItemIds;
    // 是否有复习计划
    private Boolean hasReviewPlan;
}
