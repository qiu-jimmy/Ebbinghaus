package cn.zoom.ebh.utils;

import org.apache.commons.compress.archivers.zip.ZipFile;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayInputStream;
import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

class WordDocxParserUtilTest {
    private static final String IMAGE = "docx://word/media/image1.png";

    @TempDir
    Path tempDir;

    @Test
    void preservesAllSixIndependentImageModulesInRealDocument() throws Exception {
        Path sample = Path.of(System.getProperty("ebh.sampleDocx",
                "C:/Users/28190/Documents/Codex/2026-11-07/new-chat/reference/LangChain_Interview_New_Format_Optimized(1).docx"));
        org.junit.jupiter.api.Assumptions.assumeTrue(Files.isRegularFile(sample), "Set -Debh.sampleDocx to the real fixture");

        var parsed = WordDocxParserUtil.parseWordDocx(sample.toFile());
        var items = WordDocxParserUtil.splitToPreviewItems(parsed, "###", sample.getFileName().toString());
        long images = items.stream().flatMap(item -> Arrays.stream(item.get("content").split("/!&")))
                .filter(IMAGE::equals).count();

        assertEquals(6, images);
        var firstModules = Arrays.asList(items.get(0).get("content").split("/!&"));
        assertTrue(firstModules.indexOf(IMAGE) >= 2);
        assertFalse(items.get(0).get("title").isBlank());
        assertTrue(parsed.getImages() == null || parsed.getImages().isEmpty());
    }

    @Test
    void splitsAdjacentModulesAndStyledTags() throws Exception {
        Path file = tempDir.resolve("styled.docx");
        try (var doc = new XWPFDocument(); var out = Files.newOutputStream(file)) {
            var p = doc.createParagraph();
            p.createRun().setText("《标题》题目《标题E》《提示词》提示《提示词E》《");
            var styled = p.createRun();
            styled.setBold(true);
            styled.setText("模块1");
            p.createRun().setText("》");
            var body = p.createRun();
            body.setBold(true);
            body.setItalic(true);
            body.setColor("FF0000");
            body.setFontSize(24);
            body.setText("第一段");
            p.createRun().setText("《模块1E》《模块2》第二段《模块2E》");
            doc.createParagraph().createRun().setText("###");
            doc.write(out);
        }
        var items = WordDocxParserUtil.splitToPreviewItems(
                WordDocxParserUtil.parseWordDocx(file.toFile()), "###", "styled.docx");
        assertEquals(1, items.size());
        assertEquals("题目", items.get(0).get("title"));
        assertEquals("提示", items.get(0).get("hint"));
        assertEquals("第一段/!&第二段", items.get(0).get("content"));
    }

    @Test
    void previewNeverReadsTheEmbeddedImageStream() throws Exception {
        Path file = tempDir.resolve("damaged-media.docx");
        try (var doc = new XWPFDocument(); var out = Files.newOutputStream(file)) {
            var paragraph = doc.createParagraph();
            paragraph.createRun().setText("《模块1》");
            paragraph.createRun().addPicture(new ByteArrayInputStream(new byte[512]),
                    XWPFDocument.PICTURE_TYPE_PNG, "image1.png", 1000, 1000);
            paragraph.createRun().setText("《模块1E》");
            doc.write(out);
        }
        long start;
        try (var zip = new ZipFile(file.toFile())) {
            var image = zip.getEntry("word/media/image1.png");
            assertEquals(8, image.getMethod());
            start = image.getDataOffset();
        }
        try (var zip = new RandomAccessFile(file.toFile(), "rw")) {
            zip.seek(start);
            zip.write(0xff); // Invalid DEFLATE block type, detectable only when the image stream is read.
        }
        try (var zip = new ZipFile(file.toFile())) {
            assertThrows(java.io.IOException.class, () ->
                    zip.getInputStream(zip.getEntry("word/media/image1.png")).readAllBytes());
        }
        var items = WordDocxParserUtil.splitToPreviewItems(
                WordDocxParserUtil.parseWordDocx(file.toFile()), "###", "damaged-media.docx");
        assertEquals(IMAGE, items.get(0).get("content"));
    }

    @Test
    void rejectsCorruptDocuments() throws Exception {
        Path file = Files.writeString(tempDir.resolve("corrupt.docx"), "invalid");
        assertThrows(Exception.class, () -> WordDocxParserUtil.parseWordDocx(file.toFile()));
    }
}
