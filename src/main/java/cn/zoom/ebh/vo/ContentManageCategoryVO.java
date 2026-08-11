package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;
import java.util.List;

@Data
public class ContentManageCategoryVO implements Serializable {
    /**
     * 分类id
     */
    private Long categoryId;
    /**
     * 分类名称
     */
    private String name;
    /**
     * 分类下内容数量
     */
    private Integer itemNums;
    /**
     * 分类下内容
     */
    private List<ContentManageItemVO> items;
}
