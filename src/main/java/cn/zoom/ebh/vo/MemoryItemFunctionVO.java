package cn.zoom.ebh.vo;

import lombok.Data;
import org.springframework.ai.tool.annotation.ToolParam;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-12-30-19:34
 */
@Data
public class MemoryItemFunctionVO implements Serializable {
    @ToolParam(description = "记忆内容的标题")
    private String title;
    @ToolParam(description = "记忆内容的内容")
    private String content;
    @ToolParam(description = "记忆内容的提示词")
    private String hint;
}
