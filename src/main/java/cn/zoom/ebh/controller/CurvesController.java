package cn.zoom.ebh.controller;

import cn.zoom.ebh.dto.CurvesDTO;
import cn.zoom.ebh.dto.updateCurvesDTO;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.CurvesService;
import cn.zoom.ebh.vo.CurvesAndIdVo;
import cn.zoom.ebh.vo.CurvesDetailVO;
import cn.zoom.ebh.vo.CurvesVO;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-10:46
 */
@RestController
@RequestMapping("/curves")
@Slf4j
public class CurvesController {

    @Resource
    private CurvesService curvesService;

    /***
     * 添加曲线
     * @param curvesDTO
     * @return
     */
    @PostMapping("/addCurves")
    public Result<CurvesVO> addCurves(@RequestBody CurvesDTO curvesDTO){
        log.info("添加曲线");
        CurvesVO curvesVO = curvesService.addCurves(curvesDTO);
        return Result.success(curvesVO);
    }

    /**
     * 删除曲线
     * @param id
     * @return
     */
    @DeleteMapping("/deleteCurves")
    public Result deleteCurves(@RequestParam Integer id){
        log.info("删除曲线");
        curvesService.deleteCurves(id);
        return Result.success();
    }

    /**
     * 获取曲线
     * @return
     */
    @GetMapping("/getCurves")
    public Result<List<CurvesAndIdVo>> getCurves(){
        log.info("获取曲线");
        List<CurvesAndIdVo> curvesVO = curvesService.getCurves();
        return Result.success(curvesVO);
    }

    /**
     * 获取曲线详情
     * @return
     */
    @GetMapping("/getCurvesDetail")
    public Result<CurvesDetailVO> getCurvesDetail(@RequestParam Integer id){
        log.info("获取曲线详情");
        CurvesDetailVO curvesDetailVO = curvesService.getCurvesDetail(id);
        return Result.success(curvesDetailVO);
    }

    /**
     * 修改曲线
     * @param updateCurvesDTO
     * @return
     */
    @PostMapping("/updateCurves")
    public Result updateCurves(@RequestBody updateCurvesDTO updateCurvesDTO){
        log.info("更新曲线");
        curvesService.updateCurves(updateCurvesDTO);
        return Result.success();
    }
}
