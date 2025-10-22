package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-22-12:27
 */
@Data
public class MemoryDetailsItemDTO implements Serializable {
    private Long memoryItemId;
    private Long memoryCategoryId;
}
