package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * @param
 * @return
 * @Date: 2025-10-21-19:06
 */
@Data
public class MemoryItemsListVO implements Serializable {
    // id
    private String memoryItemId;
    // 标题
    private String title;
    // 创建 时间
    private LocalDate createdAt;
    // 当前阶段
    private Integer currentStage;
    // 总阶段
    private Integer totalStages;
    // 状态
    private Integer status;
}
