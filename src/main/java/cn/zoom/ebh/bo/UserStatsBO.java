package cn.zoom.ebh.bo;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * @param
 * @return
 * @Date: 2025-10-16-14:58
 */
@Data
public class UserStatsBO  implements Serializable {
    private Integer continuousDays;     // 连续签到天数
    private Integer totalDays;          // 累计签到天数
    private LocalDate checkInDate;
}
