package cn.zoom.ebh.bo;

import lombok.Data;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * @param
 * @return
 * @Date: 2025-10-16-16:30
 */
@Data
public class UserHourNumsBO  implements Serializable {
    // 总时长
    private BigDecimal totalHours;
    // 已规划记忆数
    private Integer PlanedNums;
    // 预复习记忆数
    private Integer reviewNums;
}
