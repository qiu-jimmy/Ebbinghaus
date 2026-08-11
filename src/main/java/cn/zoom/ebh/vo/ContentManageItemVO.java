package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

@Data
public class ContentManageItemVO implements Serializable {
    /**
     * 主键id
     */
    private String itemId;
    /**
     * 标题
     */
    private String itemTitle;
}
