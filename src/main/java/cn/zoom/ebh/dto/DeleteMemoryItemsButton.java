package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.HashMap;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-11-13-9:49
 */
@Data
public class DeleteMemoryItemsButton implements Serializable {
    // 使用String类型接收，避免前端大整数精度丢失
    private HashMap<String, List<String>> categoryIdAndMemoryItemIds;
    private Boolean hasReviewPlan;
}
