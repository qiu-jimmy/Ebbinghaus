package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;
import java.math.BigDecimal;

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
    // 今日学习时长
    private BigDecimal todayTotalHours;
}
