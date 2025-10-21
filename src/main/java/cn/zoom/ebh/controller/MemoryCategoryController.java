package cn.zoom.ebh.controller;

import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.impl.MemoryCategoryServiceImpl;
import cn.zoom.ebh.vo.MemoryCategoryVO;
import cn.zoom.ebh.vo.PlanMessageVO;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
    public List<MemoryCategoryVO> searchCategory(String keyword) {
        log.info("搜索记忆内容分类：{}", keyword);
        return memoryCategoryService.searchCategory(keyword);
    }
}
