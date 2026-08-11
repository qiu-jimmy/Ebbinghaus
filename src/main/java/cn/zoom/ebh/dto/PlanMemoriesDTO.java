package cn.zoom.ebh.dto;

import cn.zoom.ebh.vo.MemoryItemVO;
import lombok.Data;

import java.io.Serializable;
import java.util.HashMap;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-11-12-18:01
 */
@Data
public class PlanMemoriesDTO implements Serializable {
    // 分类id和记忆内容ids
    private HashMap<Long, List<Long>> categoryIdAndMemoryItemIds;
    // 曲线内容
    private Long curveId;
}
