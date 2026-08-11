package cn.zoom.ebh.info;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
    * 文本运行信息（格式化文本块）
 */
@Data
public class RunInfo {
    private String text;
    private boolean bold;
    private boolean italic;
    private String underline;
    private int fontSize;
    private String fontFamily;
    private String color;
    private List<String> imageIds = new ArrayList<>();
}