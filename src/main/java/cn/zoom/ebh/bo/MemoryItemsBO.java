package cn.zoom.ebh.bo;

import lombok.Data;

/**
 * @param
 * @return
 * @Date: 2025-11-12-12:23
 */
@Data
public class MemoryItemsBO {
    // 主键id
    private Long id;
    // 标题
    private String title;
    // 分类id
    private Long categoryId;
    // 内容
    private String content;
    // 提示
    private String hint;
}
