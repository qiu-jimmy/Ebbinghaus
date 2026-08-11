package cn.zoom.ebh.bo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-21-19:09
 */
@Data
public class MemoryItemsListBO implements Serializable {
    // 当前阶段
    private Integer currentStage;
    // 总阶段
    private Integer totalStages;
}
