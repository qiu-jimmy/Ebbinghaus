package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.dto.CurvesDTO;
import cn.zoom.ebh.dto.updateCurvesDTO;
import cn.zoom.ebh.entity.MemoryCurve;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.MemoryCurveMapper;
import cn.zoom.ebh.service.CurvesService;
import cn.zoom.ebh.vo.CurvesAndIdVo;
import cn.zoom.ebh.vo.CurvesDetailVO;
import cn.zoom.ebh.vo.CurvesVO;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-10:48
 */
@Service
public class CurvesServiceImpl extends ServiceImpl<MemoryCurveMapper, MemoryCurve> implements CurvesService {

    @Resource
    private MemoryCurveMapper memoryCurveMapper;

    public CurvesVO addCurves(CurvesDTO curvesDTO) {
        CurvesVO curvesVO = new CurvesVO();
        MemoryCurve memoryCurve = new MemoryCurve();
        Long userId = getUserIdBySaToken();
        int totalStages = curvesDTO.getIntervalTime().split(",").length;
        memoryCurve.setUserId(userId)
                .setTotalStages(totalStages)
                .setName(curvesDTO.getName())
                .setIntervalTime(curvesDTO.getIntervalTime())
                .setCreatedAt(LocalDateTime.now())
                .setUpdatedAt(LocalDateTime.now());
        memoryCurveMapper.insert(memoryCurve);
        BeanUtils.copyProperties(curvesDTO, curvesVO);
        return curvesVO;
    }

    public void deleteCurves(Integer id) {
        memoryCurveMapper.deleteById(id);
    }

    public List<CurvesAndIdVo> getCurves() {
        Long userId = getUserIdBySaToken();
        List<CurvesAndIdVo> curvesVOList =  memoryCurveMapper.getCurvesNameAndIntervalTime(userId);
        CurvesAndIdVo curvesVO = new CurvesAndIdVo();
        curvesVO.setName("标准艾宾浩斯曲线");
        curvesVO.setIntervalTime("1,2,4,7,15,30,90,180");
        curvesVO.setId(1);
        curvesVOList.add(0, curvesVO);
        return curvesVOList;
    }

    @Override
    public CurvesDetailVO getCurvesDetail(Integer id) {
        MemoryCurve memoryCurve = memoryCurveMapper.selectById(id);
        CurvesDetailVO curvesDetailVO = new CurvesDetailVO();
        curvesDetailVO.setName(memoryCurve.getName());
        curvesDetailVO.setIntervalTime(memoryCurve.getIntervalTime());
        curvesDetailVO.setTotalStages(memoryCurve.getTotalStages());
        Integer totalDays = 0;
        String[] split = memoryCurve.getIntervalTime().split(",");
        for (String s : split) {
            totalDays += Integer.parseInt(s);
        }
        curvesDetailVO.setTotalDays(totalDays);
        return curvesDetailVO;
    }

    /**
     * 修改曲线
     * @param updateCurvesDTO
     */
    @Override
    public void updateCurves(updateCurvesDTO updateCurvesDTO) {
        memoryCurveMapper.updateNameAndIntervalTimeById(updateCurvesDTO.getId(), updateCurvesDTO.getName(), updateCurvesDTO.getIntervalTime(), LocalDateTime.now());
    }

    private Long getUserIdBySaToken(){
        // 检查是否已登录
        if (!StpUtil.isLogin()) {
            throw new getUserBySaTokenException("用户未登录，请先登录");
        }
        Long userId = StpUtil.getLoginIdAsLong();

        return userId;
    }
}
