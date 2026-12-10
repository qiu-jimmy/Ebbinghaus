package cn.zoom.ebh.utils;

import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PreviewImportParserTest {
    @TempDir
    Path directory;

    @Test
    void importsAllThreeIllustratedRowsFromTheDownloadTemplate() throws Exception {
        Path file = directory.resolve("template.xlsx");
        try (var template = getClass().getResourceAsStream("/templates/memory-import.xlsx")) {
            assertNotNull(template);
            Files.copy(template, file);
        }
        var items = PreviewImportParser.parse(file, ".xlsx", "template.xlsx");
        assertEquals(List.of("集合的交集与并集是什么？", "五四运动为什么爆发？", "红黑树如何维持近似平衡？"),
                items.stream().map(item -> item.get("title")).toList());
        for (var item : items) {
            String[] modules = item.get("content").split("/!&");
            assertEquals(3, modules.length);
            assertTrue(modules[0].startsWith("xlsx://xl/media/"));
            assertTrue(modules[1].startsWith("参考答案："));
            assertTrue(modules[2].startsWith("延伸追问："));
        }
    }

    @Test
    void rejectsAnExcelRowWithNoBodyText() throws Exception {
        Path file = directory.resolve("missing-content.xlsx");
        try (var workbook = new XSSFWorkbook(); var stream = Files.newOutputStream(file)) {
            var sheet = workbook.createSheet();
            var header = sheet.createRow(0);
            header.createCell(0).setCellValue("标题");
            header.createCell(1).setCellValue("提示词");
            header.createCell(2).setCellValue("内容");
            var row = sheet.createRow(1);
            row.createCell(0).setCellValue("没有正文");
            row.createCell(2).setCellValue("《模块1》\nimage\n《模块1E》");
            workbook.write(stream);
        }
        var error = assertThrows(PreviewImportParser.InvalidTemplate.class,
                () -> PreviewImportParser.parse(file, ".xlsx", "missing-content.xlsx"));
        assertTrue(error.getMessage().contains("第 2 行"));
    }

    @Test
    void txtAndMarkdownUseWordMarkersAndPreserveNewlines() throws Exception {
        String document = "\uFEFF《标题》集合《标题E》\r\n《模块1》\r\n- 交集\r\n- 并集\r\n《模块1E》\r\n"
                + "###\r\n《标题》历史《标题E》\r\n《提示词》时间《提示词E》\r\n《模块1》1919 年《模块1E》";
        for (String extension : List.of(".txt", ".md")) {
            Path file = Files.writeString(directory.resolve("cards" + extension), document);
            var items = PreviewImportParser.parse(file, extension, file.getFileName().toString());
            assertEquals(2, items.size());
            assertEquals("集合", items.get(0).get("title"));
            assertEquals("- 交集\n- 并集", items.get(0).get("content"));
            assertEquals("时间", items.get(1).get("hint"));
        }
    }
}
