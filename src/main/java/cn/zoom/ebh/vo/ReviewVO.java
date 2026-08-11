package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-24-11:36
 */
@Data
public class ReviewVO implements Serializable {
    private String content;
    private String title;
    private String hint;
    private Integer currentStage;
    private Integer totalStages;
    // 复习记忆总数
    private Integer reviewNums;
    private String memoryItemId;
}
