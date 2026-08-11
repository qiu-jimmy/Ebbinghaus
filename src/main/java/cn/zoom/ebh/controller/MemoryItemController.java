package cn.zoom.ebh.controller;

import cn.zoom.ebh.dto.*;
import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.result.WordParseResult;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.utils.WordDocxParserUtil;
import cn.zoom.ebh.vo.ContentManageVO;
import cn.zoom.ebh.vo.MemoryItemVO;
import cn.zoom.ebh.vo.MemoryItemsListVO;
import jakarta.annotation.Resource;
import lombok.extern.java.Log;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 记忆内容控制器
 */
@RestController
@RequestMapping("/memoryItems")
@Slf4j
public class MemoryItemController {
    @Resource
    private MemoryItemService memoryItemService;
    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;

    // TODO: ， 前端添加记忆需要有样式
    @PostMapping(value = "/memory/import-docx", 
                 consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
                 produces = MediaType.APPLICATION_JSON_VALUE + ";charset=UTF-8")
    public Result<?> importDocx(
            @RequestPart("file") MultipartFile file) {
        try (InputStream in = file.getInputStream()) {
            WordParseResult parsed = WordDocxParserUtil.parseWordDocx(in);
            // 分段：如果你的文档里有“###”分隔符段落，则会被切分为多个 MemoryItem
            List<MemoryItem> items = WordDocxParserUtil.splitBySeparatorWithFormat(parsed, "###");
            // 返回你关心的字段
            List<Map<String, Object>> dto = new ArrayList<>();
            for (MemoryItem it : items) {
                Map<String, Object> row = new HashMap<>();
                row.put("title", it.getTitle());
                row.put("hint", it.getHint());
                row.put("content", it.getContent()); // 规则拼好的内容（含 ### 和 /!&）
                dto.add(row);
            }
            return Result.success(dto);
        } catch (Exception e) {
            return Result.error(e.getMessage());
        }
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
    public Result batchAddMemoryItems(@RequestBody List<MemoryItemsDTO> MemoryItemsDTO) {
        memoryItemService.batchAddMemoryItems(MemoryItemsDTO);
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






