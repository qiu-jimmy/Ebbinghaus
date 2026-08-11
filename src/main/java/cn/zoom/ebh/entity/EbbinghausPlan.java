package cn.zoom.ebh.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.experimental.Accessors;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

@Data
@EqualsAndHashCode(callSuper = false)
@Accessors(chain = true)
@TableName("ebbinghaus_plans")
public class EbbinghausPlan implements Serializable {

    private static final long serialVersionUID = 1L;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    @TableField("memory_item_id")
    private Long memoryItemId;

    @TableField("user_id")
    private Long userId;

    @TableField("category_id")
    private Long categoryId;

    @TableField("curve_id")
    private Long curveId;

    @TableField("first_review_date")
    private LocalDate firstReviewDate;

    @TableField("review_dates")
    private String reviewDates; // ”2025-10-16,2025-10-16,2025-10-17“
    // 4. 定义日期格式（与字符串格式匹配：yyyy-MM-dd）
    // DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    @TableField("current_stage")
    private Integer currentStage;

    @TableField("total_stages")
    private Integer totalStages;

    @TableField("is_completed")
    private Boolean isCompleted;

    @TableField("completion_rate")
    private BigDecimal completionRate;

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;
}



