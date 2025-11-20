package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.HashMap;
import java.util.List;

/**
 * 批量停止记忆DTO
 * @param
 * @return
 * @Date: 2025-11-13
 */
@Data
public class BatchStopMemoryItemsDTO implements Serializable {
    // 使用String类型接收，避免前端大整数精度丢失
    private HashMap<String, List<String>> categoryIdAndMemoryItemIds;
}

