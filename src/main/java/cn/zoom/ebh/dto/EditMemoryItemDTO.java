package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-22-17:49
 */
@Data
public class EditMemoryItemDTO implements Serializable {
    private String title;
    private String hint;
    private String content;
    private Long memoryItemId;
}
