package cn.zoom.ebh.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 每日预复习计划表
 */
@Data
@TableName("daily_review_plans")
public class DailyReviewPlan {
    
    /**
     * 预复习计划ID
     */
    @TableId(type = IdType.AUTO)
    private Long id;
    
    /**
     * 用户ID
     */
    private Long userId;
    
    /**
     * 记忆内容ID
     */
    private Long memoryItemId;
    
    /**
     * 分类ID
     */
    private Long categoryId;
    
    /**
     * 复习日期
     */
    private LocalDate reviewDate;
    
    /**
     * 复习阶段：1,2,4,7,15,30,90,180天
     */
    private Integer reviewStage;
    
    /**
     * 是否已完成复习
     */
    private Boolean isCompleted;
    
    /**
     * 创建时间
     */
    private LocalDateTime createdAt;
    
    /**
     * 更新时间
     */
    private LocalDateTime updatedAt;

    /**
     *  内容得分（记得 2分 不记得 1分 最后一次一定要是记得  完成逻辑： 是记得且大于等于5分）
     */
    private Integer score;

    /**
     *  标记一下如果第一次就点“不记得”按钮 则明天接着复习
     */
    private Integer isTomorrowReview;

}






