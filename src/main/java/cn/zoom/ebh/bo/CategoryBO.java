package cn.zoom.ebh.bo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-21-12:53
 */
@Data
public class CategoryBO implements Serializable {
    /**
     * 收纳数量
     */
    private Integer collectNum;
    /**
     * 待复习数量
     */
    private Integer reviewNum;

}
