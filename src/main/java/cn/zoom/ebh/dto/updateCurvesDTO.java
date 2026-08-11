package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-18-13:08
 */
@Data
public class updateCurvesDTO  implements Serializable {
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
