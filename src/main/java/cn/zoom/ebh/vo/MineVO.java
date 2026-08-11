package cn.zoom.ebh.vo;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * @param
 * @return
 * @Date: 2025-10-16-13:41
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MineVO implements Serializable {
    private Integer continuousDays;     // 连续签到天数
    private Integer totalDays;          // 累计签到天数
    /**
     * 累计签到时长
     */
    private BigDecimal totalHours;
    /**
     * 用户昵称
     */
    private String nickname;

    /**
     * 头像URL
     */
    private String avatarUrl;

    /**
     * 个人签名
     */
    private String signature;

    /**
     * 已规划记忆数
     */
    private Integer memoryPlanned;

    /**
     * 今日复习数量
     */
    private Integer todayReviewNumbers;

    /**
     * 今日记忆数
     */
    private Integer todayMemoryNumbers;
}
