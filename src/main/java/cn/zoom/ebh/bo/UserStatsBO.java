package cn.zoom.ebh.bo;

import lombok.Data;

/**
 * @param
 * @return
 * @Date: 2025-10-16-14:58
 */
@Data
public class UserStatsBO {
    private Integer continuous_days;     // 连续签到天数
    private Integer total_days;          // 累计签到天数
}
