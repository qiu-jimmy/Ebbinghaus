package cn.zoom.ebh.utils;

import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.info.ParagraphInfo;
import cn.zoom.ebh.info.RunInfo;
import cn.zoom.ebh.result.WordParseResult;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ooxml.POIXMLDocumentPart;
import org.apache.poi.xwpf.usermodel.*;

import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.openxml4j.opc.PackageAccess;

import java.io.File;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.commons.compress.archivers.zip.ZipFile;

/**
 * Word (.docx) 解析工具类
 * 支持富文本段落解析、同段多模块/跨 Run 标签定位，以及内嵌图片路径提取。
 */
@Slf4j
public class WordDocxParserUtil {

    private static final String IMG_TOKEN_PREFIX = "[[__EBH_DOCX_IMG:";
    private static final String IMG_TOKEN_SUFFIX = "__]]";
    private static final Pattern IMG_TOKEN_PATTERN =
            Pattern.compile("\\[\\[__EBH_DOCX_IMG:((?:word|xl)/media/[^\n]+?)__]]");
    private static final Pattern XML_REL_ID_PATTERN =
            Pattern.compile("(?:embed|id)\\s*=\\s*\"(rId\\d+)\"");

    public static WordParseResult parseWordDocx(File file) throws Exception {
        // POI falls back to buffering every ZIP part when the central directory cannot be opened.
        try (ZipFile directory = new ZipFile(file)) {
            if (directory.getEntry("[Content_Types].xml") == null) {
                throw new IllegalArgumentException("Missing DOCX content types");
            }
        }
        try (OPCPackage pkg = OPCPackage.open(file, PackageAccess.READ);
             XWPFDocument document = new MetadataOnlyXWPFDocument(pkg)) {
            return extractAll(document);
        }
    }

    private static WordParseResult extractAll(XWPFDocument document) {
        WordParseResult result = new WordParseResult();
        List<ParagraphInfo> paragraphs = new ArrayList<>();
        StringBuilder plainText = new StringBuilder();
        StringBuilder formattedText = new StringBuilder();

        List<XWPFParagraph> docParagraphs = document.getParagraphs();
        // 仅处理最后一个分隔符 "###" 之前的内容；若无分隔符则处理全文
        int cutoffExclusive = docParagraphs.size();
        for (int i = docParagraphs.size() - 1; i >= 0; i--) {
            XWPFParagraph p = docParagraphs.get(i);
            String t = p.getText();
            if (t != null && t.trim().equals("###")) {
                cutoffExclusive = i;
                break;
            }
        }

        for (int i = 0; i < cutoffExclusive; i++) {
            XWPFParagraph paragraph = docParagraphs.get(i);
            ParagraphInfo paraInfo = extractParagraphInfoAndImages(document, paragraph);
            paragraphs.add(paraInfo);

            String paraText = paragraph.getText();
            if (paraText != null && !paraText.trim().isEmpty()) {
                plainText.append(paraText).append("\n");
            }

            String formattedPara = formatPlainParagraphWithImages(paragraph, paraInfo);
            formattedText.append(formattedPara);
            paraInfo.setFormattedMarkdown(formattedPara);
        }

        result.setParagraphs(paragraphs);
        result.setPlainText(plainText.toString());
        result.setFormattedText(formattedText.toString());
        return result;
    }

    /**
     * 提取段落与每个 XWPFRun 的样式及内嵌图片路径
     */
    private static ParagraphInfo extractParagraphInfoAndImages(
            XWPFDocument document,
            XWPFParagraph paragraph) {
        ParagraphInfo paraInfo = new ParagraphInfo();
        paraInfo.setText(paragraph.getText());
        paraInfo.setStyle(paragraph.getStyle());

        String style = paragraph.getStyle();
        if (style != null && style.startsWith("Heading")) {
            String levelStr = style.replace("Heading", "");
            try {
                paraInfo.setHeadingLevel(Integer.parseInt(levelStr));
            } catch (NumberFormatException e) {
                paraInfo.setHeadingLevel(0);
            }
        }

        paraInfo.setAlignment(paragraph.getAlignment() != null ? paragraph.getAlignment().toString() : null);

        List<RunInfo> runs = new ArrayList<>();
        boolean paraHasImage = false;
        List<XWPFRun> docRuns = paragraph.getRuns();

        for (int runIdx = 0; runIdx < docRuns.size(); runIdx++) {
            XWPFRun run = docRuns.get(runIdx);
            RunInfo runInfo = new RunInfo();
            runInfo.setText(run.getText(0));
            runInfo.setBold(run.isBold());
            runInfo.setItalic(run.isItalic());
            runInfo.setUnderline(run.getUnderline() != null ? run.getUnderline().toString() : null);
            runInfo.setFontSize(run.getFontSize());
            runInfo.setFontFamily(run.getFontFamily());
            runInfo.setColor(run.getColor());

            List<XWPFPictureData> runPictures = extractPictureDataFromRun(document, run);
            for (XWPFPictureData picData : runPictures) {
                String part = picData.getPackagePart().getPartName().getName();
                if (part.startsWith("/word/media/")) {
                    runInfo.getImageIds().add(part.substring(1));
                    paraHasImage = true;
                }
            }

            runs.add(runInfo);
        }

        paraInfo.setHasImage(paraHasImage);
        paraInfo.setRuns(runs);
        return paraInfo;
    }

    /**
     * 双保险提取 XWPFRun 内的图片关系：
     * 1. 标准 POI run.getEmbeddedPictures()
     * 2. 回退扫描底层 CTR XML 中的 r:embed / r:id 关系引用（兼容 anchor 浮动图或 VML 图）
     */
    private static List<XWPFPictureData> extractPictureDataFromRun(XWPFDocument document, XWPFRun run) {
        List<XWPFPictureData> list = new ArrayList<>();
        List<XWPFPicture> embedded = run.getEmbeddedPictures();
        if (embedded != null && !embedded.isEmpty()) {
            for (XWPFPicture pic : embedded) {
                if (pic != null && pic.getPictureData() != null) {
                    list.add(pic.getPictureData());
                }
            }
            if (!list.isEmpty()) {
                return list;
            }
        }

        if (document != null && run.getCTR() != null) {
            try {
                String xml = run.getCTR().xmlText();
                if (xml != null && (xml.contains("blip") || xml.contains("imagedata"))) {
                    Matcher m = XML_REL_ID_PATTERN.matcher(xml);
                    Set<String> seenRelIds = new LinkedHashSet<>();
                    while (m.find()) {
                        String relId = m.group(1);
                        if (seenRelIds.add(relId)) {
                            POIXMLDocumentPart part = document.getRelationById(relId);
                            if (part instanceof XWPFPictureData picPart) {
                                list.add(picPart);
                            }
                        }
                    }
                }
            } catch (Exception e) {
                log.debug("回退提取 Run XML 图片关系异常: {}", e.getMessage());
            }
        }
        return list;
    }

    /**
     * 保留段落文字和图片顺序，忽略 Word 字符样式。
     */
    private static String formatPlainParagraphWithImages(XWPFParagraph paragraph, ParagraphInfo paraInfo) {
        StringBuilder result = new StringBuilder();
        List<XWPFRun> docRuns = paragraph.getRuns();
        List<RunInfo> runInfos = paraInfo.getRuns();
        for (int idx = 0; idx < docRuns.size(); idx++) {
            result.append(docRuns.get(idx).text());

            // 在当前 Run 的精确顺序位置插入内嵌图片占位符
            if (idx < runInfos.size()) {
                List<String> imgIds = runInfos.get(idx).getImageIds();
                if (imgIds != null && !imgIds.isEmpty()) {
                    for (String assetId : imgIds) {
                        result.append(IMG_TOKEN_PREFIX).append(assetId).append(IMG_TOKEN_SUFFIX);
                    }
                }
            }
        }

        if (result.length() == 0) {
            return "";
        }
        result.append("\n\n");
        return result.toString();
    }

    /**
     * 根据分隔符分割内容（旧方法，保持纯文本 /!& 拼接完全向后兼容）
     */
    public static List<MemoryItem> splitBySeparatorWithFormat(
            WordParseResult result, String separator) {

        List<MemoryItem> items = new ArrayList<>();
        if (result == null || result.getParagraphs() == null) {
            return items;
        }
        List<ParagraphInfo> paragraphs = result.getParagraphs();

        List<Integer> separatorIndices = new ArrayList<>();
        for (int i = 0; i < paragraphs.size(); i++) {
            String text = paragraphs.get(i).getText();
            if (text != null && text.trim().equals(separator)) {
                separatorIndices.add(i);
            }
        }

        if (separatorIndices.isEmpty()) {
            MemoryItem item = buildContentItem(paragraphs, 0, paragraphs.size(), result);
            items.add(item);
            return items;
        }

        int startIndex = 0;
        for (int sepIndex : separatorIndices) {
            if (sepIndex > startIndex) {
                MemoryItem item = buildContentItem(paragraphs, startIndex, sepIndex, result);
                items.add(item);
            }
            startIndex = sepIndex + 1;
        }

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

    public static List<Map<String, String>> splitToPreviewItems(
            WordParseResult result, String separator, String fileName) {
        List<ParagraphInfo> paragraphs = result.getParagraphs();
        List<Map<String, String>> items = new ArrayList<>();
        int start = 0;
        for (int end = 0; end <= paragraphs.size(); end++) {
            if (end < paragraphs.size() && !separator.equals(paragraphs.get(end).getText().trim())) {
                continue;
            }
            SectionParsedData section = extractSectionData(paragraphs, start, end);
            start = end + 1;
            List<String> modules = new ArrayList<>();
            for (String chunk : section.moduleChunks) {
                Matcher matcher = IMG_TOKEN_PATTERN.matcher(chunk);
                int offset = 0;
                while (matcher.find()) {
                    addTextModule(modules, chunk.substring(offset, matcher.start()));
                    String path = matcher.group(1);
                    modules.add((path.startsWith("xl/") ? "xlsx://" : "docx://") + path);
                    offset = matcher.end();
                }
                addTextModule(modules, chunk.substring(offset));
            }
            String title = section.rawTitle == null ? "" : section.rawTitle.trim();
            String hint = section.rawHint == null ? "" : section.rawHint.trim();
            if (!modules.isEmpty() || !title.isEmpty() || !hint.isEmpty()) {
                items.add(Map.of(
                        "title", truncateToCodePoints(title.isEmpty() ? fileName : title, 100),
                        "hint", truncateToCodePoints(hint, 200),
                        "content", String.join("/!&", modules)));
            }
        }
        return items;
    }

    private static void addTextModule(List<String> modules, String text) {
        if (!text.isBlank()) {
            modules.add(text.trim());
        }
    }

    /**
     * 构建旧版 MemoryItem（剥离图片占位符，保持纯文本 /!& 拼接不变）
     */
    private static MemoryItem buildContentItem(List<ParagraphInfo> paragraphs,
                                               int start, int end,
                                               WordParseResult result) {
        MemoryItem item = new MemoryItem();
        if (paragraphs == null || start >= end || start < 0 || end > paragraphs.size()) {
            return item;
        }

        SectionParsedData parsedData = extractSectionData(paragraphs, start, end);
        item.setTitle(truncateToCodePoints(parsedData.rawTitle == null ? "" : parsedData.rawTitle.trim(), 100));
        item.setHint(parsedData.rawHint == null ? "" : parsedData.rawHint.trim());

        List<String> textOnlyChunks = new ArrayList<>();
        for (String chunk : parsedData.moduleChunks) {
            if (chunk == null) continue;
            String stripped = IMG_TOKEN_PATTERN.matcher(chunk).replaceAll("").trim();
            if (!stripped.isEmpty()) {
                textOnlyChunks.add(stripped);
            }
        }
        item.setContent(String.join("/!&", textOnlyChunks));
        return item;
    }

    /**
     * 基于完整格式化流提取单个分段内的标题、提示词与《模块N》…《模块NE》内容
     * 天然兼容同段落多模块（如《模块2》…《模块2E》《模块3》[图片]《模块3E》）及跨 Run 带样式标签
     */
    private static SectionParsedData extractSectionData(List<ParagraphInfo> paragraphs, int start, int end) {
        StringBuilder sectionTextBuilder = new StringBuilder();
        StringBuilder streamBuilder = new StringBuilder();
        List<ParagraphInfo> sectionParagraphs = paragraphs.subList(start, end);

        for (ParagraphInfo para : sectionParagraphs) {
            String t = para.getText();
            if (t != null) {
                sectionTextBuilder.append(t);
            }
            String formatted = para.getFormattedMarkdown();
            if (formatted != null && !formatted.trim().isEmpty()) {
                if (streamBuilder.length() > 0) {
                    streamBuilder.append("\n\n");
                }
                streamBuilder.append(formatted.trim());
            }
        }

        String sectionText = sectionTextBuilder.toString();
        String formattedStream = streamBuilder.toString();

        String rawTitle = extractBetween(sectionText, "《标题》", "《标题E》");
        String rawHint = extractBetween(sectionText, "《提示词》", "《提示词E》");

        List<String> moduleChunks = new ArrayList<>();
        int moduleIndex = 1;
        int searchFrom = 0;

        while (true) {
            String startBody = "模块" + moduleIndex;
            String endBody = "模块" + moduleIndex + "E";

            Pattern startPat = buildStyledTagPattern(startBody);
            Pattern endPat = buildStyledTagPattern(endBody);

            Matcher startMatcher = startPat.matcher(formattedStream);
            if (!startMatcher.find(searchFrom)) {
                // 若按顺序向后未找到，回退全文搜索一次以兼容非严格顺序排版
                startMatcher = startPat.matcher(formattedStream);
                if (!startMatcher.find()) {
                    break;
                }
            }
            int contentStart = startMatcher.end();

            Matcher endMatcher = endPat.matcher(formattedStream);
            if (!endMatcher.find(contentStart)) {
                break;
            }
            int contentEnd = endMatcher.start();
            searchFrom = endMatcher.end();

            String extracted = formattedStream.substring(contentStart, contentEnd);
            extracted = stripTemplateTags(extracted).trim();
            if (!extracted.isEmpty()) {
                moduleChunks.add(extracted);
            }
            moduleIndex++;
        }

        // 若文档未使用任何《模块N》标记，则将去除了模板标签的段落作为降级模块
        if (moduleChunks.isEmpty() && extractBetween(sectionText, "《模块1》", "《模块1E》") == null) {
            String fallback = stripTemplateTags(formattedStream).trim();
            if (!fallback.isEmpty()) {
                moduleChunks.add(fallback);
            }
        }

        return new SectionParsedData(rawTitle, rawHint, moduleChunks);
    }

    /**
     * 构建兼容跨 Run 夹杂 HTML/Markdown 样式包裹的《标签》匹配正则
     */
    private static Pattern buildStyledTagPattern(String tagBody) {
        String gap = "(?:</?(?:span|u|strong|em|b|i)(?:\\s+[^>]*)?>|\\*)*";
        StringBuilder regex = new StringBuilder();
        regex.append("《").append(gap);
        for (int i = 0; i < tagBody.length(); i++) {
            regex.append(Pattern.quote(String.valueOf(tagBody.charAt(i)))).append(gap);
        }
        regex.append("》");
        return Pattern.compile(regex.toString(), Pattern.CASE_INSENSITIVE);
    }

    private static class SectionParsedData {
        final String rawTitle;
        final String rawHint;
        final List<String> moduleChunks;

        SectionParsedData(String rawTitle, String rawHint, List<String> moduleChunks) {
            this.rawTitle = rawTitle;
            this.rawHint = rawHint;
            this.moduleChunks = moduleChunks;
        }
    }

    private static String extractBetween(String text, String startTag, String endTag) {
        if (text == null) return null;
        int s = text.indexOf(startTag);
        if (s < 0) return null;
        s += startTag.length();
        int e = text.indexOf(endTag, s);
        if (e < 0) return null;
        return text.substring(s, e);
    }

    private static String truncateToCodePoints(String s, int maxCodePoints) {
        if (s == null) return "";
        int len = s.codePointCount(0, s.length());
        if (len <= maxCodePoints) return s;
        int endIndex = s.offsetByCodePoints(0, maxCodePoints);
        return s.substring(0, endIndex);
    }

    private static String stripTemplateTags(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        // 移除可能跨 Run 被样式包裹的《标题/提示词/模块X》标签残留，但不误伤图片占位符
        String gap = "(?:</?(?:span|u|strong|em|b|i)(?:\\s+[^>]*)?>|\\*)*";
        return text
                .replaceAll("《" + gap + "(?:标题E?|提示词E?|模块\\d+E?)" + gap + "》", "")
                .replaceAll("《[^》]{0,16}》", "");
    }
}
