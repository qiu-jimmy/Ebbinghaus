package cn.zoom.ebh.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.TableField;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.experimental.Accessors;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 签到记录表
 * 
 * @author Ebbinghaus
 * @since 2024-01-01
 */
@Data
@EqualsAndHashCode(callSuper = false)
@Accessors(chain = true)
@TableName("check_in_records")
public class CheckInRecords implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 签到记录ID
     */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /**
     * 用户ID
     */
    @TableField("user_id")
    private Long userId;

    /**
     * 签到日期
     */
    @TableField("check_in_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate checkInDate;

    /**
     * 连续签到天数
     */
    @TableField("continuous_days")
    private Integer continuousDays;

    /**
     * 累计签到天数
     */
    @TableField("total_days")
    private Integer totalDays;

    /**
     * 创建时间
     */
    @TableField("created_at")
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createdAt;


    /**
     * 累计小时数
     */
    @TableField("total_hours")
    private BigDecimal totalHours;

    /**
     * 学习时长
     */
    @TableField("study_hours")
    private BigDecimal studyHours;
}
