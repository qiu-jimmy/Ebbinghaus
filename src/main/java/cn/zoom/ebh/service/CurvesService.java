package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.CurvesDTO;
import cn.zoom.ebh.dto.updateCurvesDTO;
import cn.zoom.ebh.vo.CurvesAndIdVo;
import cn.zoom.ebh.vo.CurvesDetailVO;
import cn.zoom.ebh.vo.CurvesVO;

import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-10:49
 */
public interface CurvesService {
    CurvesVO addCurves(CurvesDTO curvesDTO);

    void deleteCurves(Integer id);

    List<CurvesAndIdVo> getCurves();

    CurvesDetailVO getCurvesDetail(Integer id);

    void updateCurves(updateCurvesDTO updateCurvesDTO);
}
