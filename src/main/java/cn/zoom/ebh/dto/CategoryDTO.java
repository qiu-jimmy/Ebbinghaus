package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-21-14:35
 */
@Data
public class CategoryDTO implements Serializable {
    private String name;
    private String iconUrl;
    private String details;
}
