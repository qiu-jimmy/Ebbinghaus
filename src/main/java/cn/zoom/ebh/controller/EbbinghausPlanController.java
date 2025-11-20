package cn.zoom.ebh.controller;

import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.EbbinghausPlanService;
import cn.zoom.ebh.vo.ReviewVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 艾宾浩斯复习计划控制器
 * @author zoom
 * @date 2025-01-21
 */
@RestController
@RequestMapping("/ebbinghausPlans")
public class EbbinghausPlanController {

    @Autowired
    private EbbinghausPlanService ebbinghausPlanService;


    /**
     * 获取复习计划
     * @return
     */
    @GetMapping("/reviewPlan")
    public Result<List<ReviewVO>> getReviewPlan() {
        List<ReviewVO> reviewVO = ebbinghausPlanService.getReviewPlan();
        return Result.success(reviewVO);
    }

    /**
     * 记得按钮
     * @param memoryItemId
     */
    @GetMapping("/remember")
    public Result remember(Long memoryItemId) {
        ebbinghausPlanService.remember(memoryItemId);
        return Result.success();
    }

    /**
     * 不记得按钮
     * @param memoryItemId
     */
    @GetMapping("/UnRemember")
    public Result UnRemember(Long memoryItemId) {
        ebbinghausPlanService.UnRemember(memoryItemId);
        return Result.success();
    }
    /**
     * 删除按钮(status传更改后的状态 0/1)
     */
    @GetMapping("/changeStatus")
    public Result changeStatus(Long memoryItemId,Integer status){
        ebbinghausPlanService.changeStatus(memoryItemId,status);
        return Result.success();
    }
}


