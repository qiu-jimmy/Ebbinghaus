package cn.zoom.ebh.controller;

import cn.zoom.ebh.dto.ReviewButtonDTO;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.EbbinghausPlanService;
import cn.zoom.ebh.vo.ReviewVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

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
     * @param reviewButtonDTO
     */
    @PostMapping("/remember")
    public Result<Boolean> remember(@RequestBody ReviewButtonDTO reviewButtonDTO) {
        Boolean isOver = ebbinghausPlanService.remember(reviewButtonDTO);
        return Result.success(isOver);
    }

    /**
     * 不记得按钮
     * @param reviewButtonDTO
     */
    @PostMapping("/UnRemember")
    public Result UnRemember(@RequestBody ReviewButtonDTO reviewButtonDTO) {
        ebbinghausPlanService.UnRemember(reviewButtonDTO);
        return Result.success();
    }
    /**
     * 删除按钮(status传更改后的状态 0/1)
     */
    @GetMapping("/changeStatus")
    public Result changeStatus(@RequestParam Long memoryItemId,@RequestParam Integer status){
        ebbinghausPlanService.changeStatus(memoryItemId,status);
        return Result.success();
    }
}


