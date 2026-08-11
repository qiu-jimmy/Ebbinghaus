package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-12-29-17:56
 */
@Data
public class TureCategoryDetailsVO implements Serializable {
    private String details;
    private String name;
    private Integer collectionNum;
    private List<CategoryDetailsVO> categoryDetailsVOList;
}
