package cn.zoom.ebh.controller;

import cn.zoom.ebh.dto.CategoryDTO;
import cn.zoom.ebh.dto.CategoryDetailsVO;
import cn.zoom.ebh.dto.TureCategoryDetailsVO;
import cn.zoom.ebh.dto.UpdateCategoryDTO;
import cn.zoom.ebh.entity.MemoryCategoriesItems;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.impl.MemoryCategoryServiceImpl;
import cn.zoom.ebh.vo.*;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-14:55
 */
@RestController
@RequestMapping("/memoryCategory")
@Slf4j
public class MemoryCategoryController {

    @Resource
    private MemoryCategoryService memoryCategoryService;


    @GetMapping("/getEditCategoryDetail")
    public Result<EditCategoryDetailVO> getEditCategoryDetail(@RequestParam Long categoryId){
        return memoryCategoryService.getEditCategoryDetail(categoryId);
    }


    @GetMapping("/getCategoryList")
    public List<MemoryCategoryVO> getCategoryList() {
        log.info("获取记忆内容分类列表");
        return memoryCategoryService.getCategoryList();
    }

    /**
     * 获取计划页面信息
     * @return
     */
    @GetMapping("/getPlanMessage")
    public PlanMessageVO getPlanMessage() {
        log.info("获取计划页面信息");
        return memoryCategoryService.getPlanMessage();

    }

    /**
     * 模糊搜索记忆内容分类
     * @param keyword
     * @return
     */
    @GetMapping("/searchCategory")
    public List<MemoryCategoryVO> searchCategory(@RequestParam String keyword) {
        log.info("搜索记忆内容分类：{}", keyword);
        return memoryCategoryService.searchCategory(keyword);
    }

    /**
     * 搜索所有记忆内容分类
     * @param keyword
     * @return
     */
    @GetMapping("/searchAllCategory")
    public List<AllMemoryCategoryVO> searchAllCategory(@RequestParam String keyword) {
        log.info("搜索所有记忆内容分类：{}", keyword);
        return memoryCategoryService.searchAllCategory(keyword);
    }

    @GetMapping("/addOtherCategory")
    public Result addOtherCategory(@RequestParam Long categoryId) throws Exception {
        log.info("添加其他人的分类");
        return memoryCategoryService.addOtherCategory(categoryId);
    }
    /**
     * 知识库 点击查看分类详情
     * @param categoryId
     * @return
     */
    @GetMapping("/getCategoryDetail")
    public Result<TureCategoryDetailsVO> getCategoryDetail(@RequestParam Long categoryId) {
        log.info("查看分类详情");
        TureCategoryDetailsVO categoryDetail = memoryCategoryService.getCategoryDetail(categoryId);
        return Result.success(categoryDetail);
    }

    @PostMapping("/addCategory")
    public Result addCategory(@RequestBody CategoryDTO categoryDTO) {
        log.info("添加记忆内容分类");
        memoryCategoryService.addCategory(categoryDTO);
        return Result.success();
    }

    /**
     * 更新记忆内容分类
     * @param updateCategoryDTO
     * @return
     */
    @PostMapping("/updateCategory")
    public Result updateCategory(@RequestBody UpdateCategoryDTO updateCategoryDTO) {
        log.info("更新记忆内容分类");
        memoryCategoryService.updateCategory(updateCategoryDTO);
        return Result.success();
    }

    @GetMapping("/deleteCategory")
    public Result<List<MemoryCategoriesItems>> deleteCategory(@RequestParam Long deleteCategoryID) {
        log.info("删除记忆内容分类");
        List<MemoryCategoriesItems> result = memoryCategoryService.deleteCategory(deleteCategoryID);
        return Result.success(result);
    }

    /**
     * 批量删除记忆内容分类
     * @param deleteCategoryIDs
     * @return
     */
    @DeleteMapping("/deleteCategories")
    public Result<List<MemoryCategoriesItems>> deleteCategories(@RequestParam List<Long> deleteCategoryIDs){
        log.info("批量删除记忆内容分类");
        List<MemoryCategoriesItems> result = memoryCategoryService.deleteCategories(deleteCategoryIDs);
        return Result.success(result);
    }


}
