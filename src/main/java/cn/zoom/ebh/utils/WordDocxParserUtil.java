package cn.zoom.ebh.utils;

import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.info.ImageInfo;
import cn.zoom.ebh.info.ParagraphInfo;
import cn.zoom.ebh.info.RunInfo;
import cn.zoom.ebh.result.WordParseResult;
import com.baomidou.mybatisplus.core.metadata.TableInfo;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.xwpf.usermodel.*;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * @param
 * @return
 * @Date: 2025-11-10-11:45
 */
@Slf4j
public class WordDocxParserUtil {
    public static WordParseResult parseWordDocx(InputStream inputStream) throws Exception {
        WordParseResult result = new WordParseResult();
        try (XWPFDocument document = new XWPFDocument(inputStream)) {
            // 一次性提取所有信息（只遍历一次）
            WordParseResult extractResult = extractAll(document);
            result.setParagraphs(extractResult.getParagraphs());
            result.setImages(extractResult.getImages());
            result.setPlainText(extractResult.getPlainText());
            result.setFormattedText(extractResult.getFormattedText());
        }
        return result;
    }
    private static WordParseResult extractAll(XWPFDocument document) {
        WordParseResult result = new WordParseResult();
        // 初始化
        List<ParagraphInfo> paragraphs = new ArrayList<>();
        Map<String, ImageInfo> images = new HashMap<>();
        StringBuilder plainText = new StringBuilder();
        StringBuilder formattedText = new StringBuilder();
        // ========== 遍历段落（只遍历一次） ==========
        List<XWPFParagraph> docParagraphs = document.getParagraphs();
        // 仅处理最后一个分隔符 "###" 之前的内容；若无分隔符则处理全文
        int cutoffExclusive = docParagraphs.size();
        for (int i = docParagraphs.size() - 1; i >= 0; i--) {
            XWPFParagraph p = docParagraphs.get(i);
            String t = p.getText();
            if (t != null && t.trim().equals("###")) {
                cutoffExclusive = i; // 不包含该分隔符行
                break;
            }
        }
        for (int i = 0; i < cutoffExclusive; i++) {
            XWPFParagraph paragraph = docParagraphs.get(i);
            // 1. 提取段落信息（包含格式信息）
            ParagraphInfo paraInfo = extractParagraphInfo(paragraph);
            paragraphs.add(paraInfo);

            // 2. 构建纯文本
            String paraText = paragraph.getText();
            if (paraText != null && !paraText.trim().isEmpty()) {
                plainText.append(paraText).append("\n");
            }

            // 3. 构建格式化文本（Markdown格式，默认使用 markdown）
            String formattedPara = formatParagraphToMarkdown(paragraph, "markdown");
            formattedText.append(formattedPara);
            paraInfo.setFormattedMarkdown(formattedPara);
        }

        // 注意：文档中的图片会被跳过，不进行处理
        // 将收集到的数据写回到结果对象
        result.setParagraphs(paragraphs);
        result.setImages(images);
        result.setPlainText(plainText.toString());
        result.setFormattedText(formattedText.toString());
        return result;

    }
    /**
     * 提取段落信息（包含所有格式信息）
     */
    private static ParagraphInfo extractParagraphInfo(XWPFParagraph paragraph) {
        ParagraphInfo paraInfo = new ParagraphInfo();
        paraInfo.setText(paragraph.getText());
        paraInfo.setStyle(paragraph.getStyle());

        // 判断标题级别
        String style = paragraph.getStyle();
        if (style != null && style.startsWith("Heading")) {
            String levelStr = style.replace("Heading", "");
            try {
                paraInfo.setHeadingLevel(Integer.parseInt(levelStr));
            } catch (NumberFormatException e) {
                paraInfo.setHeadingLevel(0);
            }
        }

        paraInfo.setAlignment(paragraph.getAlignment() != null ?
                paragraph.getAlignment().toString() : null);

        // 提取Runs（保留格式信息）
        List<RunInfo> runs = new ArrayList<>();
        for (XWPFRun run : paragraph.getRuns()) {
            RunInfo runInfo = new RunInfo();
            runInfo.setText(run.getText(0));
            runInfo.setBold(run.isBold());
            runInfo.setItalic(run.isItalic());
            runInfo.setUnderline(run.getUnderline() != null ?
                    run.getUnderline().toString() : null);
            runInfo.setFontSize(run.getFontSize());
            runInfo.setFontFamily(run.getFontFamily());
            runInfo.setColor(run.getColor());

            runs.add(runInfo);
        }
        paraInfo.setRuns(runs);

        return paraInfo;
    }

    /**
     * 将段落转换为指定格式
     * @param paragraph Word 段落
     * @param format 输出格式：markdown, miniprogram, html
     */
    private static String formatParagraphToMarkdown(
            XWPFParagraph paragraph, String format) {

        String style = paragraph.getStyle();
        String text = paragraph.getText();

        if (text == null || text.trim().isEmpty()) {
            return "";
        }

        StringBuilder result = new StringBuilder();

        // 处理标题
        if (style != null && style.startsWith("Heading")) {
            String levelStr = style.replace("Heading", "");
            try {
                int level = Integer.parseInt(levelStr);
                if ("miniprogram".equals(format)) {
                    // 小程序：使用文本节点 + 样式
                    result.append("<text style='font-size: ").append(18 + (3 - level) * 2)
                            .append("pt; font-weight: bold;'>");
                } else {
                    result.append("#".repeat(level)).append(" ");
                }
            } catch (NumberFormatException e) {
                // 忽略
            }
        }

        // 遍历 Runs
        for (XWPFRun run : paragraph.getRuns()) {
            String runText = run.getText(0);
            if (runText == null || runText.isEmpty()) {
                continue;
            }

            if ("miniprogram".equals(format)) {
                // ========== 小程序格式 ==========
                StringBuilder styleBuilder = new StringBuilder();

                // 加粗
                if (run.isBold()) {
                    styleBuilder.append("font-weight: bold; ");
                }

                // 斜体
                if (run.isItalic()) {
                    styleBuilder.append("font-style: italic; ");
                }

                // 字体大小
                if (run.getFontSize() > 0) {
                    styleBuilder.append("font-size: ").append(run.getFontSize()).append("pt; ");
                }

                // 颜色
                if (run.getColor() != null && !run.getColor().isEmpty()) {
                    styleBuilder.append("color: ").append(run.getColor()).append("; ");
                }

                // 下划线（小程序不支持，可以用边框模拟）
                if (run.getUnderline() != null && !run.getUnderline().toString().equalsIgnoreCase("none")) {
                    styleBuilder.append("text-decoration: underline; ");
                }

                // 构建 text 标签
                if (styleBuilder.length() > 0) {
                    result.append("<text style='").append(styleBuilder.toString()).append("'>")
                            .append(runText).append("</text>");
                } else {
                    result.append(runText);
                }

            } else {
                // ========== Markdown/HTML 格式 ==========
                // 加粗
                if (run.isBold()) {
                    runText = "**" + runText + "**";
                }

                // 斜体
                if (run.isItalic()) {
                    runText = "*" + runText + "*";
                }

                // 字体大小
                if (run.getFontSize() > 0) {
                    runText = "<span style='font-size:" + run.getFontSize() + "pt'>"
                            + runText + "</span>";
                }

                // 颜色
                if (run.getColor() != null && !run.getColor().isEmpty()) {
                    runText = "<span style='color:" + run.getColor() + "'>" + runText + "</span>";
                }

                // 下划线
                if (run.getUnderline() != null && !run.getUnderline().toString().equalsIgnoreCase("none")) {
                    runText = "<u>" + runText + "</u>";
                }

                result.append(runText);
            }
        }

        result.append("\n\n");
        return result.toString();
    }

    /**
     * 根据分隔符分割内容（保留格式）
     */
    public static List<MemoryItem> splitBySeparatorWithFormat(
            WordParseResult result, String separator) {

        List<MemoryItem> items = new ArrayList<>();
        if (result == null || result.getParagraphs() == null) {
            return items;
        }
        List<ParagraphInfo> paragraphs = result.getParagraphs();
        String formattedText = result.getFormattedText() == null ? "" : result.getFormattedText();

        // 按段落索引找到分隔符位置
        List<Integer> separatorIndices = new ArrayList<>();
        for (int i = 0; i < paragraphs.size(); i++) {
            String text = paragraphs.get(i).getText();
            if (text != null && text.trim().equals(separator)) {
                separatorIndices.add(i);
            }
        }

        // 如果没有分隔符，返回整个文档作为一个内容项
        if (separatorIndices.isEmpty()) {
            MemoryItem item = buildContentItem(paragraphs, 0, paragraphs.size(), result);
            items.add(item);
            return items;
        }

        // 分割内容
        int startIndex = 0;
        for (int sepIndex : separatorIndices) {
            if (sepIndex > startIndex) {
                MemoryItem item = buildContentItem(paragraphs, startIndex, sepIndex, result);
                items.add(item);
            }
            startIndex = sepIndex + 1;
        }

        // 处理最后一个分隔符之后的内容
        if (startIndex < paragraphs.size()) {
            boolean hasContent = false;
            for (int i = startIndex; i < paragraphs.size(); i++) {
                String text = paragraphs.get(i).getText();
                if (text != null && !text.trim().isEmpty() && !text.trim().equals(separator)) {
                    hasContent = true;
                    break;
                }
            }
            if (hasContent) {
                MemoryItem item = buildContentItem(paragraphs, startIndex, paragraphs.size(), result);
                items.add(item);
            }
        }

        return items;
    }

    /**
     * 构建内容项（包含格式）
     */
    private static MemoryItem buildContentItem(List<ParagraphInfo> paragraphs,
                                               int start, int end,
                                               WordParseResult result) {
        MemoryItem item = new MemoryItem();
        if (paragraphs == null || start >= end || start < 0 || end > paragraphs.size()) {
            return item;
        }

        // 1) 汇总当前分段的纯文本（用于按标记解析）
        StringBuilder sectionTextBuilder = new StringBuilder();
        List<ParagraphInfo> sectionParagraphs = paragraphs.subList(start, end);
        for (ParagraphInfo para : sectionParagraphs) {
            String t = para.getText();
            if (t != null) {
                sectionTextBuilder.append(t);
            }
        }
        String sectionText = sectionTextBuilder.toString();

        // 2) 标题：《标题》…《标题E》，最多展示10个字
        String rawTitle = extractBetween(sectionText, "《标题》", "《标题E》");
        item.setTitle(truncateToCodePoints(rawTitle == null ? "" : rawTitle.trim(), 100));

        // 3) 提示词：《提示词》…《提示词E》
        String hint = extractBetween(sectionText, "《提示词》", "《提示词E》");
        item.setHint(hint == null ? "" : hint.trim());

        // 4) 内容模块：《模块1》…《模块1E》, 《模块2》…《模块2E》 ... 递增查找
        // 规则：只处理文本模块，文档中的图片会被跳过不处理；
        // 多个模块之间用 "/!&" 分隔。
        List<String> moduleChunks = new ArrayList<>();
        int moduleIndex = 1;
        while (true) {
            String startTag = "《模块" + moduleIndex + "》";
            String endTag   = "《模块" + moduleIndex + "E》";
            String moduleText = extractBetween(sectionText, startTag, endTag);
            if (moduleText == null) {
                // 当模块1不存在时，说明没有任何模块；退出
                if (moduleIndex == 1) {
                    break;
                }
                // 否则说明已提取完毕
                break;
            }

            // 定位模块段落范围
            int[] paraRange = findParagraphRangeForModule(sectionParagraphs, startTag, endTag);

            // 组装模块：只处理文本内容，跳过图片
            StringBuilder moduleBuilder = new StringBuilder();
            for (int idx = paraRange[0]; idx <= paraRange[1] && idx < sectionParagraphs.size(); idx++) {
                ParagraphInfo p = sectionParagraphs.get(idx);
                String formatted = p.getFormattedMarkdown();
                if (formatted == null) continue;

                // 只保留模块标签内的内容，截掉标签外的杂项文本
                if (idx == paraRange[0]) {
                    int startPos = formatted.indexOf(startTag);
                    if (startPos >= 0) {
                        formatted = formatted.substring(startPos + startTag.length());
                    }
                }
                if (idx == paraRange[1]) {
                    int endPos = formatted.indexOf(endTag);
                    if (endPos >= 0) {
                        formatted = formatted.substring(0, endPos);
                    }
                }

                formatted = stripTemplateTags(formatted);
                formatted = formatted.trim();
                if (formatted.isEmpty()) continue;
                if (moduleBuilder.length() > 0) {
                    moduleBuilder.append("\n\n");
                }
                moduleBuilder.append(formatted);
            }

            moduleChunks.add(moduleBuilder.toString());
            moduleIndex++;
        }

        // 如果未按标记抽取到模块，则尝试把"非标题/提示"的段落当作一个模块
        if (moduleChunks.isEmpty()) {
            StringBuilder fallback = new StringBuilder();
            for (ParagraphInfo p : sectionParagraphs) {
                String formatted = stripTemplateTags(p.getFormattedMarkdown());
                if (formatted == null) continue;
                formatted = formatted.trim();
                if (formatted.isEmpty()) continue;
                if (fallback.length() > 0) fallback.append("\n\n");
                fallback.append(formatted);
            }
            if (fallback.length() > 0) {
                moduleChunks.add(fallback.toString());
            }
        }

        // 5) 用 "###" 分隔拼接最终 content
        String content = String.join("/!&", moduleChunks);
        item.setContent(content); // 若你的实体命名为 content，请改成 item.setContent(content);

//        // 6) 图片引用（供外部使用，非硬性）
//        List<String> imageRefs = new ArrayList<>();
//        for (ParagraphInfo para : sectionParagraphs) {
//            if (para.isHasImage() && para.getRuns() != null) {
//                for (RunInfo run : para.getRuns()) {
//                    if (run.getImageIds() != null) {
//                        imageRefs.addAll(run.getImageIds());
//                    }
//                }
//            }
//        }
//        item.setImageReferences(imageRefs);

        return item;
    }

    /* ================= 工具函数 ================= */

    private static String extractBetween(String text, String startTag, String endTag) {
        if (text == null) return null;
        int s = text.indexOf(startTag);
        if (s < 0) return null;
        s += startTag.length();
        int e = text.indexOf(endTag, s);
        if (e < 0) return null;
        return text.substring(s, e);
    }

    // 以 Unicode 码点计数截断，避免截断半个字符（中英文混排安全）
    private static String truncateToCodePoints(String s, int maxCodePoints) {
        if (s == null) return "";
        int len = s.codePointCount(0, s.length());
        if (len <= maxCodePoints) return s;
        int endIndex = s.offsetByCodePoints(0, maxCodePoints);
        return s.substring(0, endIndex);
    }

    // 粗略定位模块的段落范围（找到包含 startTag 的段落到包含 endTag 的段落）
    private static int[] findParagraphRangeForModule(List<ParagraphInfo> paras, String startTag, String endTag) {
        int startIdx = -1, endIdx = -1;
        for (int i = 0; i < paras.size(); i++) {
            String t = paras.get(i).getText();
            if (t == null) continue;
            if (startIdx == -1 && t.contains(startTag)) startIdx = i;
            if (t.contains(endTag)) { endIdx = i; break; }
        }
        if (startIdx == -1) startIdx = 0;
        if (endIdx == -1) endIdx = Math.max(startIdx, paras.size() - 1);
        return new int[]{startIdx, endIdx};
    }

    private static String stripTemplateTags(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        return text.replaceAll("《[^》]*》", "");
    }
}
