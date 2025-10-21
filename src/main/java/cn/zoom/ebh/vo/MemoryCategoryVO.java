package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-18-15:00
 */
@Data
public class MemoryCategoryVO implements Serializable {
    /**
     * 分类id
     */
    private Long id;
    /**
     * 图标路径
     */
    private String iconUrl;
    /**
     * 分类名称
     */
    private String name;
    /**
     * 收纳数量
     */
    private Integer collectNum;
    /**
     * 待复习数量
     */
    private Integer reviewNum;


}
