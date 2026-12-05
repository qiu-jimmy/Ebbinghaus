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
import java.util.Map;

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


    /**
     * 动态下发轻量矢量分类图标清单（方案一：零图片体积，前端直接按变体 A 极简线框渲染）
     */
    @GetMapping("/icons")
    public Result<List<Map<String, String>>> getCategoryIcons() {
        List<Map<String, String>> icons = List.of(
                Map.of("key", "icon:code", "label", "编程代码", "path", "<polyline points='16 18 22 12 16 6'/><polyline points='8 6 2 12 8 18'/><line x1='14' y1='4' x2='10' y2='20'/>"),
                Map.of("key", "icon:book", "label", "书籍阅读", "path", "<path d='M4 19.5A2.5 2.5 0 0 1 6.5 17H20'/><path d='M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'/><line x1='9' y1='7' x2='15' y2='7'/>"),
                Map.of("key", "icon:globe", "label", "语言英语", "path", "<circle cx='12' cy='12' r='9'/><line x1='3' y1='12' x2='21' y2='12'/><path d='M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18'/>"),
                Map.of("key", "icon:pen", "label", "笔记摘录", "path", "<path d='M12 20h9'/><path d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'/>"),
                Map.of("key", "icon:algo", "label", "算法结构", "path", "<rect x='4' y='4' width='6' height='6' rx='1'/><rect x='14' y='14' width='6' height='6' rx='1'/><path d='M10 7h4a3 3 0 0 1 3 3v4'/>"),
                Map.of("key", "icon:target", "label", "考证目标", "path", "<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='5'/><circle cx='12' cy='12' r='1.5'/>"),
                Map.of("key", "icon:db", "label", "数据库", "path", "<ellipse cx='12' cy='5' rx='8' ry='3'/><path d='M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5'/><path d='M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'/>"),
                Map.of("key", "icon:bulb", "label", "灵感思维", "path", "<path d='M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z'/><path d='M9 20h6'/>"),
                Map.of("key", "icon:chart", "label", "金融经济", "path", "<polyline points='22 7 13.5 15.5 8.5 10.5 2 17'/><polyline points='16 7 22 7 22 13'/>"),
                Map.of("key", "icon:flask", "label", "科学实验", "path", "<line x1='8' y1='3' x2='16' y2='3'/><path d='M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3'/>"),
                Map.of("key", "icon:music", "label", "音乐艺术", "path", "<path d='M9 18V5l12-2v13'/><circle cx='6' cy='18' r='3'/><circle cx='18' cy='16' r='3'/>"),
                Map.of("key", "icon:star", "label", "星标收藏", "path", "<polygon points='12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2'/>"),
                Map.of("key", "icon:layers", "label", "架构设计", "path", "<polygon points='12 2 2 7 12 12 22 7 12 2'/><polyline points='2 12 12 17 22 12'/><polyline points='2 17 12 22 22 17'/>"),
                Map.of("key", "icon:terminal", "label", "运维命令", "path", "<polyline points='4 17 10 11 4 5'/><line x1='12' y1='19' x2='20' y2='19'/>"),
                Map.of("key", "icon:bookmark", "label", "高频考点", "path", "<path d='M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'/>"),
                Map.of("key", "icon:compass", "label", "综合百科", "path", "<circle cx='12' cy='12' r='9'/><polygon points='16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8'/>")
        );
        return Result.success(icons);
    }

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
