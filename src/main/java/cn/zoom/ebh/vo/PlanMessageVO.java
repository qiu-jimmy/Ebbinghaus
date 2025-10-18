package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-18-18:51
 */
@Data
public class PlanMessageVO implements Serializable {
    // 已规划记忆数
    private Integer PlanedNums;
    // 预复习记忆数
    private Integer reviewNums;
}
