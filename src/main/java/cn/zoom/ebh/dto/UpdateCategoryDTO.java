package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-12-28-18:58
 */
@Data
public class UpdateCategoryDTO implements Serializable {
    private Long id;
    private String name;
    private String iconUrl;
    private String details;
}
