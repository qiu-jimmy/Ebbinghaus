package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-22-11:00
 */
@Data
public class SearchMemoryItemDTO implements Serializable {
    private String keyword;
    private Long categoryId;
}
