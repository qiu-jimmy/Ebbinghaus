package cn.zoom.ebh.controller;

import cn.zoom.ebh.vo.MemoryItemFunctionVO;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

/**
 * @param
 * @return
 * @Date: 2025-12-30-19:27
 */

@Component
public class AiProgram {
    @Tool(description = "根据接收的内容生成该内容的助记")
    public String generateMemorization(@ToolParam(description = "查询的条件", required = true) MemoryItemFunctionVO memoryItemFunctionVO) {
        return "请根据接收的内容生成该内容的助记";
    }

    @Tool(description = "根据接收的内容生成该内容的解释并让用户完全彻底理解该内容")
    public String generateExplanation(@ToolParam(description = "查询的条件", required = true) MemoryItemFunctionVO memoryItemFunctionVO) {
        return "请根据接收的内容生成该内容的解释并让用户完全彻底理解该内容";
    }
}
