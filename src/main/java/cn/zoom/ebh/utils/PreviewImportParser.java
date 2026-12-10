package cn.zoom.ebh.utils;

import cn.zoom.ebh.info.ParagraphInfo;
import cn.zoom.ebh.result.WordParseResult;
import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.openxml4j.opc.PackageAccess;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFClientAnchor;
import org.apache.poi.xssf.usermodel.XSSFPicture;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class PreviewImportParser {
    private static final Pattern MODULE_TAG = Pattern.compile("《模块[0-9]+E?》");
    private static final Pattern IMAGE_SLOT = Pattern.compile("(?m)^[\\t ]*image[\\t ]*$|\\n(?:[\\t ]*\\n){2,}");

    private PreviewImportParser() {
    }

    public static final class InvalidTemplate extends IllegalArgumentException {
        private InvalidTemplate(String message) {
            super(message);
        }
    }

    public static List<Map<String, String>> parse(Path path, String extension, String name) throws Exception {
        return switch (extension) {
            case ".docx" -> WordDocxParserUtil.splitToPreviewItems(
                    WordDocxParserUtil.parseWordDocx(path.toFile()), "###", name);
            case ".txt", ".md" -> parseText(path, name);
            case ".xlsx" -> parseExcel(path, name);
            default -> throw new IllegalArgumentException("不支持此文件格式");
        };
    }

    private static List<Map<String, String>> parseText(Path path, String name) throws Exception {
        List<ParagraphInfo> paragraphs = new ArrayList<>();
        try (var reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
            var section = new StringBuilder();
            String line = reader.readLine();
            if (line != null && line.startsWith("\uFEFF")) line = line.substring(1);
            while (line != null) {
                if ("###".equals(line.strip())) {
                    paragraphs.add(paragraph(section.toString()));
                    paragraphs.add(paragraph("###"));
                    section.setLength(0);
                } else {
                    section.append(line).append('\n');
                }
                line = reader.readLine();
            }
            if (!section.isEmpty()) paragraphs.add(paragraph(section.toString()));
        }
        return split(paragraphs, name);
    }

    private static List<Map<String, String>> parseExcel(Path path, String name) throws Exception {
        try (OPCPackage pkg = OPCPackage.open(path.toFile(), PackageAccess.READ);
             XSSFWorkbook workbook = new XSSFWorkbook(pkg)) {
            var sheet = workbook.getSheetAt(0);
            var formatter = new DataFormatter();
            Row header = sheet.getRow(0);
            if (header == null || !List.of("标题", "提示词", "内容").equals(
                    List.of(cell(header, 0, formatter), cell(header, 1, formatter), cell(header, 2, formatter)))) {
                throw new InvalidTemplate("Excel 第 1 行应为「标题」「提示词」「内容」");
            }

            Map<Integer, List<XSSFPicture>> picturesByRow = new HashMap<>();
            var drawing = sheet.getDrawingPatriarch();
            if (drawing != null) {
                for (var shape : drawing.getShapes()) {
                    if (shape instanceof XSSFPicture picture && picture.getAnchor() instanceof XSSFClientAnchor anchor
                            && anchor.getCol1() == 2 && anchor.getRow1() > 0) {
                        picturesByRow.computeIfAbsent(anchor.getRow1(), key -> new ArrayList<>()).add(picture);
                    }
                }
            }

            List<Map<String, String>> items = new ArrayList<>();
            for (int index = 1; index <= sheet.getLastRowNum(); index++) {
                Row row = sheet.getRow(index);
                String title = cell(row, 0, formatter);
                String hint = cell(row, 1, formatter);
                String content = cell(row, 2, formatter);
                var pictures = picturesByRow.getOrDefault(index, List.of());
                if (title.isEmpty() && hint.isEmpty() && content.isEmpty() && pictures.isEmpty()) continue;

                String bodyText = IMAGE_SLOT.matcher(MODULE_TAG.matcher(content).replaceAll("")).replaceAll("\n");
                if (title.isBlank() || bodyText.isBlank()) {
                    throw new InvalidTemplate("Excel 第 " + (index + 1) + " 行须填写标题和正文，图片可作为补充");
                }
                content = insertPictures(content, pictures);
                // Cells already supply title and hint. Parse the content with the same module rules as Word.
                var modules = split(List.of(paragraph(content)), name);
                if (modules.isEmpty() || Arrays.stream(modules.get(0).get("content").split("/!&"))
                        .noneMatch(module -> !module.isBlank() && !module.startsWith("xlsx://"))) {
                    throw new InvalidTemplate("Excel 第 " + (index + 1) + " 行未识别到有效正文");
                }
                items.add(Map.of("title", truncate(title, 100), "hint", truncate(hint, 200),
                        "content", modules.get(0).get("content")));
            }
            return items;
        }
    }

    private static String insertPictures(String content, List<XSSFPicture> pictures) {
        if (pictures.isEmpty()) return content;
        pictures.sort(Comparator.comparingInt(picture -> ((XSSFClientAnchor) picture.getAnchor()).getDy1()));
        var slots = IMAGE_SLOT.matcher(content);
        var result = new StringBuilder();
        int index = 0;
        while (index < pictures.size() && slots.find()) {
            slots.appendReplacement(result, Matcher.quoteReplacement("\n" + imageToken(pictures.get(index++)) + "\n"));
        }
        slots.appendTail(result);
        if (index < pictures.size()) {
            int position = result.indexOf("《模块1》");
            position = position < 0 ? 0 : position + "《模块1》".length();
            var extra = new StringBuilder("\n");
            while (index < pictures.size()) extra.append(imageToken(pictures.get(index++))).append('\n');
            result.insert(position, extra);
        }
        return result.toString();
    }

    private static String imageToken(XSSFPicture picture) {
        String path = picture.getPictureData().getPackagePart().getPartName().getName();
        if (!path.matches("/xl/media/[^/\\\\\\p{Cntrl}]+")) {
            throw new IllegalArgumentException("Excel 图片路径无效");
        }
        return "[[__EBH_DOCX_IMG:" + path.substring(1) + "__]]";
    }

    private static String cell(Row row, int index, DataFormatter formatter) {
        return row == null ? "" : formatter.formatCellValue(row.getCell(index)).strip();
    }

    private static String truncate(String value, int max) {
        return value.substring(0, value.offsetByCodePoints(0, Math.min(max, value.codePointCount(0, value.length()))));
    }

    private static ParagraphInfo paragraph(String text) {
        ParagraphInfo paragraph = new ParagraphInfo();
        paragraph.setText(text);
        paragraph.setFormattedMarkdown(text);
        return paragraph;
    }

    private static List<Map<String, String>> split(List<ParagraphInfo> paragraphs, String name) {
        WordParseResult document = new WordParseResult();
        document.setParagraphs(paragraphs);
        return WordDocxParserUtil.splitToPreviewItems(document, "###", name);
    }
}
