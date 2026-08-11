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
import java.time.LocalTime;
import java.time.LocalDateTime;

/**
 * 提醒设置表
 * 
 * @author Ebbinghaus
 * @since 2024-01-01
 */
@Data
@EqualsAndHashCode(callSuper = false)
@Accessors(chain = true)
@TableName("reminder_settings")
public class ReminderSetting implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 提醒ID
     */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /**
     * 用户ID
     */
    @TableField("user_id")
    private Long userId;

    /**
     * 是否启用
     */
    @TableField("is_enabled")
    private Boolean isEnabled;

    /**
     * 提醒时间
     */
    @TableField("reminder_time")
    @JsonFormat(pattern = "HH:mm:ss")
    private LocalTime reminderTime;

    /**
     * 提醒日期（周几），如[1,2,3,4,5]表示周一到周五
     */
    @TableField("reminder_days")
    private String reminderDays;

    /**
     * 提醒消息模板
     */
    @TableField("message_template")
    private String messageTemplate;

    /**
     * 创建时间
     */
    @TableField("created_at")
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createdAt;

    /**
     * 更新时间
     */
    @TableField("updated_at")
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime updatedAt;
}

