package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-18-11:32
 */
@Data
public class CurvesAndIdVo  implements Serializable {
    /**
     * id
     */
    private Integer id;
    /**
     * 曲线名称
     */
    private String name;
    /**
     * 间隔时间
     */
    private String intervalTime;
}
