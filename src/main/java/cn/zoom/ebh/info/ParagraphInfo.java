package cn.zoom.ebh.info;

import lombok.Data;

import java.util.List;

@Data
public class ParagraphInfo {
        // 段落文本
        private String text;
        // 段落样式
        private String style;
        // 标题级别
        private Integer headingLevel;
        // 段落对齐方式
        private String alignment;
        // 段落中的所有Run（格式化文本块）
        private List<RunInfo> runs;
        // 段落中是否包含图片
        private boolean hasImage;
        // 段落渲染后的 Markdown 片段
        private String formattedMarkdown;
    }