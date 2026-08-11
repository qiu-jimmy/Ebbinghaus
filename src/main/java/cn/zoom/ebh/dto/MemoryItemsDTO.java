package cn.zoom.ebh.dto;

import lombok.Data;

/**
 * @param
 * @return
 * @Date: 2025-11-11-16:59
 */
@Data
public class MemoryItemsDTO {
        // 标题
        private Long categoryId;
        private String title;
        // 内容
        private String content;
        // 提示
        private String hint;
}
