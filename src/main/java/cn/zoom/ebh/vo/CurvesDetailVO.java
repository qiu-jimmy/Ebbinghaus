package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-18-11:16
 */
@Data
public class CurvesDetailVO implements Serializable {
    private String name;
    private String intervalTime;
    private Integer totalStages;
    private Integer totalDays;
}
