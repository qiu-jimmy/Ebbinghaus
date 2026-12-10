package cn.zoom.ebh.controller;

import cn.zoom.ebh.service.UploadQuotaService;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.entity.MemoryCategory;
import cn.zoom.ebh.mapper.MemoryCategoryMapper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class MemoryItemControllerPreviewTest {
    private final UploadQuotaService quota = mock(UploadQuotaService.class);
    private final MemoryItemService memoryItems = mock(MemoryItemService.class);
    private final MemoryCategoryMapper categories = mock(MemoryCategoryMapper.class);
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        MemoryItemController controller = new MemoryItemController() {
            @Override
            protected Long currentLoginUserId() {
                return 42L;
            }
        };
        ReflectionTestUtils.setField(controller, "uploadQuotaService", quota);
        ReflectionTestUtils.setField(controller, "memoryItemService", memoryItems);
        ReflectionTestUtils.setField(controller, "memoryCategoryMapper", categories);
        mvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void chargesCompleteMultipartAndDeletesTemporaryFileAfterSuccessfulParse() throws Exception {
        byte[] bytes;
        try (var doc = new XWPFDocument(); var out = new ByteArrayOutputStream()) {
            doc.createParagraph().createRun().setText("《标题》测试《标题E》《模块1》内容《模块1E》");
            doc.write(out);
            bytes = out.toByteArray();
        }
        AtomicReference<File> temporary = new AtomicReference<>();
        var upload = new MockMultipartFile("file", "real.docx", null, bytes) {
            @Override
            public void transferTo(File destination) throws java.io.IOException {
                temporary.set(destination);
                super.transferTo(destination);
            }
        };
        when(quota.consume(42, bytes.length)).thenReturn(-1L);
        mvc.perform(multipart("/memoryItems/memory/import-docx").file(upload))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(1))
                .andExpect(jsonPath("$.data[0].title").value("测试"))
                .andExpect(jsonPath("$.data[0].content").value("内容"));
        assertNotNull(temporary.get());
        assertFalse(temporary.get().exists());
        verify(quota).consume(42, bytes.length);
    }

    @Test
    void mapsQuotaRejectionToBusinessError() throws Exception {
        var upload = new MockMultipartFile("file", "sample.docx", null, new byte[32]);
        when(quota.consume(42, 32)).thenReturn(8L);
        mvc.perform(multipart("/memoryItems/memory/import-docx").file(upload))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.bizCode").value("MONTHLY_QUOTA_EXCEEDED"))
                .andExpect(jsonPath("$.data.remainingBytes").value(8));
    }

    @Test
    void mapsInvalidAndCorruptedFilesToBusinessErrorsAndCleansTemporaryFile() throws Exception {
        byte[] bytes = {1, 2, 3};
        mvc.perform(multipart("/memoryItems/memory/import-docx"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.bizCode").value("FILE_INVALID"));
        when(quota.consume(42, 3)).thenReturn(-1L);
        AtomicReference<File> temporary = new AtomicReference<>();
        var corrupt = new MockMultipartFile("file", "corrupt.docx", null, bytes) {
            @Override
            public void transferTo(File destination) throws java.io.IOException {
                temporary.set(destination);
                super.transferTo(destination);
            }
        };
        mvc.perform(multipart("/memoryItems/memory/import-docx").file(corrupt))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.bizCode").value("PARSE_FAILED"));
        assertNotNull(temporary.get());
        assertFalse(temporary.get().exists());
    }

    @Test
    void previewsApproximatelyOneMebibyteOfTextThroughBothUploadFormats() throws Exception {
        String card = "《标题》测试《标题E》\n《模块1》" + "正文".repeat(400) + "《模块1E》";
        byte[] bytes = (card + "\n###\n").repeat(425).getBytes(StandardCharsets.UTF_8);
        when(quota.consume(42, bytes.length)).thenReturn(-1L);
        for (String filename : new String[]{"sample.txt", "sample.md"}) {
            mvc.perform(multipart("/memoryItems/memory/import-preview")
                            .file(new MockMultipartFile("file", filename, null, bytes)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(1))
                    .andExpect(jsonPath("$.data.length()").value(425))
                    .andExpect(jsonPath("$.data[0].title").value("测试"));
        }
        verify(quota, times(2)).consume(42, bytes.length);
    }

    @Test
    void downloadsTheExcelTemplateAndPreviewsTheSameFile() throws Exception {
        byte[] bytes = mvc.perform(get("/memoryItems/memory/excel-template"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .andExpect(header().exists("Content-Disposition"))
                .andReturn().getResponse().getContentAsByteArray();
        when(quota.consume(42, bytes.length)).thenReturn(-1L);
        mvc.perform(multipart("/memoryItems/memory/import-preview")
                        .file(new MockMultipartFile("file", "sample.xlsx", null, bytes)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(1))
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].content").value(
                        org.hamcrest.Matchers.startsWith("xlsx://xl/media/")));
    }

    @Test
    void batchSaveOnlyAcceptsCategoriesOwnedByTheLoggedInUser() throws Exception {
        var category = new MemoryCategory();
        category.setId(7L);
        when(categories.getCategoryList(42L)).thenReturn(List.of(category));
        String body = "[{\"categoryId\":7,\"title\":\"标题\",\"content\":\"正文\"}]";
        mvc.perform(post("/memoryItems/batchAddMemoryItems").contentType(MediaType.APPLICATION_JSON)
                        .content(body.replace("\"categoryId\":7", "\"categoryId\":8")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0));
        verifyNoInteractions(memoryItems);
        mvc.perform(post("/memoryItems/batchAddMemoryItems").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(1));
        verify(memoryItems).batchAddMemoryItems(argThat(items -> items.size() == 1
                && items.get(0).getCategoryId() == 7L && "正文".equals(items.get(0).getContent())));
    }

    @Test
    void queriesQuotaAndMapsRedisFailure() throws Exception {
        when(quota.getQuota(42)).thenReturn(new UploadQuotaService.UploadQuota("202612", 10_737_418_240L, 4, 10_737_418_236L))
                .thenThrow(new IllegalStateException("test outage"));
        mvc.perform(get("/memoryItems/upload-quota")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.month").value("202612"))
                .andExpect(jsonPath("$.data.remainingBytes").value(10_737_418_236L));
        mvc.perform(get("/memoryItems/upload-quota")).andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.bizCode").value("QUOTA_UNAVAILABLE"));
    }
}
