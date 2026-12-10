package cn.zoom.ebh.controller;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.dto.*;
import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.mapper.MemoryCategoryMapper;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.utils.PreviewImportParser;
import cn.zoom.ebh.service.UploadQuotaService;
import cn.zoom.ebh.vo.ContentManageVO;
import cn.zoom.ebh.vo.MemoryItemVO;
import cn.zoom.ebh.vo.MemoryItemsListVO;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/**
 * 记忆内容控制器
 */
@RestController
@RequestMapping("/memoryItems")
@Slf4j
public class MemoryItemController {
    private static final Set<String> PREVIEW_EXTENSIONS = Set.of(".docx", ".txt", ".md", ".xlsx");
    @Resource
    private MemoryItemService memoryItemService;
    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;
    @Resource
    private UploadQuotaService uploadQuotaService;
    @Resource
    private MemoryCategoryMapper memoryCategoryMapper;

    /**
     * 获取当前登录用户 ID（统一由 Sa-Token 提取，严禁信任客户端传入的 userId）
     */
    protected Long currentLoginUserId() {
        return StpUtil.getLoginIdAsLong();
    }

    @PostMapping(value = "/memory/import-docx", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Result<?> importDocx(@RequestParam(value = "file", required = false) MultipartFile file,
                                @RequestParam(value = "fileName", required = false) String fileName) {
        return importPreview(file, fileName, Set.of(".docx"));
    }

    @PostMapping(value = "/memory/import-preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Result<?> importPreview(@RequestParam(value = "file", required = false) MultipartFile file,
                                   @RequestParam(value = "fileName", required = false) String fileName) {
        return importPreview(file, fileName, PREVIEW_EXTENSIONS);
    }

    @GetMapping("/memory/excel-template")
    public ResponseEntity<ClassPathResource> downloadExcelTemplate() {
        currentLoginUserId();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("记忆卡片批量导入模板.xlsx", StandardCharsets.UTF_8).build().toString())
                .body(new ClassPathResource("templates/memory-import.xlsx"));
    }

    private Result<?> importPreview(MultipartFile file, String fileName, Set<String> allowedExtensions) {
        Long userId = currentLoginUserId();
        String name = fileName == null || fileName.isBlank()
                ? (file == null ? "" : file.getOriginalFilename()) : fileName;
        String normalizedName = name == null ? "" : name.strip().toLowerCase(Locale.ROOT);
        int dot = normalizedName.lastIndexOf('.');
        String extension = dot < 0 ? "" : normalizedName.substring(dot);
        if (file == null || file.isEmpty() || !allowedExtensions.contains(extension)) {
            String message = allowedExtensions.size() == 1 ? "请上传有效的 .docx 格式 Word 文档"
                    : "请上传 .docx、.txt、.md 或 .xlsx 文件";
            return Result.error(message, Map.of("bizCode", "FILE_INVALID"));
        }

        try {
            long remaining = uploadQuotaService.consume(userId, file.getSize());
            if (remaining >= 0) {
                return Result.error(String.format(Locale.ROOT,
                                "本月批量上传额度（10GB）剩余不足（剩余 %.2f MB），额度将于下月1日自动重置",
                                remaining / (1024.0 * 1024)),
                        Map.of("bizCode", "MONTHLY_QUOTA_EXCEEDED", "remainingBytes", remaining));
            }
        } catch (RuntimeException e) {
            return quotaUnavailable(e);
        }

        Path tempFile = null;
        try {
            tempFile = Files.createTempFile("ebh-preview-", extension);
            file.transferTo(tempFile.toFile());
            List<Map<String, String>> items = PreviewImportParser.parse(tempFile, extension, name.strip());
            if (!items.isEmpty()) {
                return Result.success(items);
            }
        } catch (PreviewImportParser.InvalidTemplate e) {
            return Result.error(e.getMessage(), Map.of("bizCode", "PARSE_FAILED"));
        } catch (Exception e) {
            log.warn("批量预览解析失败，格式 {}，异常类型 {}", extension, e.getClass().getSimpleName());
        } finally {
            if (tempFile != null) {
                try {
                    Files.deleteIfExists(tempFile);
                } catch (IOException e) {
                    log.warn("无法删除批量预览临时文件", e);
                }
            }
        }
        return Result.error("文档解析失败或未识别到有效记忆内容", Map.of("bizCode", "PARSE_FAILED"));
    }

    @GetMapping("/upload-quota")
    public Result<?> getUploadQuota() {
        Long userId = currentLoginUserId();
        try {
            return Result.success(uploadQuotaService.getQuota(userId));
        } catch (RuntimeException e) {
            return quotaUnavailable(e);
        }
    }

    private Result<?> quotaUnavailable(RuntimeException e) {
        log.warn("月度上传额度查询或扣减失败", e);
        return Result.error("暂时无法核验本月上传额度，请稍后重试", Map.of("bizCode", "QUOTA_UNAVAILABLE"));
    }

    /**
     * 批量删除规划记忆按钮
     * @param deleteMemoryItemsButton
     * @return
     */
    @DeleteMapping("/deleteMemoryItemsButton")
    public Result deleteMemoryItems(@RequestBody DeleteMemoryItemsButton deleteMemoryItemsButton) {
        memoryItemService.deleteCategoryIdAndMemoryItemIds(deleteMemoryItemsButton);
        return Result.success();
    }

    /**
     * 停止记忆按钮
     * @param batchStopMemoryItemsDTO
     * @return
     */
    @PostMapping("/batchStopMemoryItemsButton")
    public Result batchStopMemoryItems(@RequestBody BatchStopMemoryItemsDTO batchStopMemoryItemsDTO) {
        memoryItemService.batchStopMemoryItems(batchStopMemoryItemsDTO);
        return Result.success();
    }
    /**
     * 规划记忆按钮
     * @param planMemoriesDTO
     */
    @PostMapping("/PlanMemories")
    public Result PlanMemories(@RequestBody PlanMemoriesDTO planMemoriesDTO) {
        memoryItemService.PlanMemories(planMemoriesDTO);
        return Result.success();
    }
    /**
     * 获取内容管理页面内容
     * @return
     */
    @GetMapping("/getContentManage")
    public Result<ContentManageVO> getContentManage() {
        return Result.success(memoryItemService.getContentManage());
    }
    /**
     * 增加记忆内容
     * @param memoryItem
     * @return
     */
    @PostMapping("/AddMemoryItems")
    public Result AddMemoryItems(@RequestBody MemoryItemDTO memoryItem) {
        memoryItemService.AddMemoryItems(memoryItem);
        return Result.success();
    }
    /**
     * 批量增加记忆内容
     * @param MemoryItemsDTO
     * @return
     */
    @PostMapping("/batchAddMemoryItems")
    public Result batchAddMemoryItems(@RequestBody List<MemoryItemsDTO> items) {
        if (items == null || items.isEmpty() || items.stream().anyMatch(item -> item == null
                || item.getCategoryId() == null || item.getTitle() == null || item.getTitle().isBlank()
                || item.getContent() == null || item.getContent().isBlank())) {
            return Result.error("请检查卡片的分类、标题和内容");
        }
        var accessibleCategories = new java.util.HashSet<Long>();
        for (var category : memoryCategoryMapper.getCategoryList(currentLoginUserId())) {
            accessibleCategories.add(category.getId());
        }
        if (items.stream().anyMatch(item -> !accessibleCategories.contains(item.getCategoryId()))) {
            return Result.error("分类不存在或无权写入");
        }
        memoryItemService.batchAddMemoryItems(items);
        return Result.success();
    }
    /**
     * 获取记忆列表
     * @return
     */
    @GetMapping("/getMemoryItems")
    public Result<List<MemoryItemsListVO>> getMemoryItems(@RequestParam Long categoryId){
        return Result.success(memoryItemService.getMemoryItems(categoryId));
    }
    /**
     * 搜索记忆内容
     *
     **/
    @PostMapping("/searchMemoryItem")
    public Result<List<MemoryItemsListVO>> searchMemoryItem(@RequestBody SearchMemoryItemDTO searchMemoryItemDTO){
        return Result.success(memoryItemService.searchMemoryItem(searchMemoryItemDTO));
    }

    /**
     * 获取记忆内容详情
     * @param memoryItemIdDTO
     * @return
     */
    @PostMapping("/getMemoryDetailsItem")
    public Result<MemoryItemVO> getMemoryDetailsItems(@RequestBody MemoryItemIdDTO memoryItemIdDTO){
        String memoryItemId = memoryItemIdDTO.getMemoryItemId();
        return Result.success(memoryItemService.getMemoryDetailsItems(Long.valueOf(memoryItemId)));
    }

    /**
     * 更改状态(status传更改后的状态 0/1)
     */
    @GetMapping("/changeStatus")
    public Result changeStatus(@RequestParam Long memoryItemId,@RequestParam Integer status){
        memoryItemService.changeStatus(memoryItemId,status);
        return Result.success();
    }
    /**
     * 删除记忆内容
     */
    @DeleteMapping("/deleteMemoryItem")
    public Result deleteMemoryItem(@RequestParam Long memoryItemId){
        memoryItemService.deleteMemoryItem(memoryItemId);
        return Result.success();
    }
    /**
     * 批量删除记忆内容
     */
    @DeleteMapping("/deleteMemoryItems")
    public Result deleteMemoryItems(@RequestBody DeleteMemoryItemsDTO deleteMemoryItemsDTO){
        memoryItemService.deleteMemoryItems(deleteMemoryItemsDTO);
        return Result.success();
    }
    /**
     * 修改记忆内容
     * @param editMemoryItemDTO
     * @return
     */
    @PostMapping("/editMemoryDetailsItem")
    public Result editMemoryDetailsItem(@RequestBody EditMemoryItemDTO editMemoryItemDTO){
        memoryItemService.editMemoryDetailsItem(editMemoryItemDTO);
        return Result.success();
    }
}






