package cn.zoom.ebh.result;

import cn.zoom.ebh.info.ImageInfo;
import cn.zoom.ebh.info.ParagraphInfo;
import com.baomidou.mybatisplus.core.metadata.TableInfo;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class WordParseResult {
    // 段落信息
    private List<ParagraphInfo> paragraphs;
    // 图片信息
    private Map<String, ImageInfo> images;
    // 文本信息
    private String plainText;
    // 格式文本信息
    private String formattedText;
}