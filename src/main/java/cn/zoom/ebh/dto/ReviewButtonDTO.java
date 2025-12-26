package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-11-26-13:22
 */
@Data
public class ReviewButtonDTO implements Serializable {

    private Long memoryItemId;

    private String reviewMode;
}
