package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.ReviewButtonDTO;
import cn.zoom.ebh.entity.EbbinghausPlan;
import cn.zoom.ebh.vo.ReviewVO;
import com.baomidou.mybatisplus.extension.service.IService;

import java.util.List;

/**
 * 艾宾浩斯复习计划服务接口
 * @author zoom
 * @date 2025-01-21
 */
public interface EbbinghausPlanService extends IService<EbbinghausPlan> {

    /**
     * 获取复习计划
     * @return
     */
    List<ReviewVO> getReviewPlan();

    /**
     * 记得按钮
     * @param
     */
    Boolean remember(ReviewButtonDTO reviewButtonDTO);

    /**
     * 不记得按钮
     * @param reviewButtonDTO
     */
    void UnRemember(ReviewButtonDTO reviewButtonDTO);

    void changeStatus(Long memoryItemId, Integer status);
}


