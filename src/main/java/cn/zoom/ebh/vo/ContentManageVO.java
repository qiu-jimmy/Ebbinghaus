package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;
import java.util.HashMap;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-11-12-14:07
 */
@Data
public class ContentManageVO implements Serializable {
    /**
     * 未选数量
     */
    private Integer unSelectItemNums;
    /**
     * 已选数量
     */
    private Integer selectItemNums;
    /**
     * 未选分类列表
     */
    private HashMap<Long, ContentManageCategoryVO> unSelectCategoryMap;
    /**
     * 已选分类列表
     */
    private HashMap<Long, ContentManageCategoryVO> SelectCategoryMap;
}

