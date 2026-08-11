package cn.zoom.ebh.dto;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.Data;

import java.time.LocalDate;

/**
 * @param
 * @return
 * @Date: 2025-10-21-17:09
 */
@Data
public class MemoryItemDTO {
    // 标题
    private String title;
    // 分类id
    private Long categoryId;
    // 内容
    private String content;
    // 提示
    private String hint;
    // 曲线id
    private Long curveId;
    // 创建时间
    private LocalDate createdAt;
    // 今日是否需要推送复习
    private Boolean needReview;
}
