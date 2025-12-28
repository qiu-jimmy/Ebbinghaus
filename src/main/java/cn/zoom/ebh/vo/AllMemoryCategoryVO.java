package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-12-27-18:59
 */
@Data
public class AllMemoryCategoryVO implements Serializable {

    private Long id;

    private Integer collectionNum;

    private String details;

    private String name;

    private String userName;
}
