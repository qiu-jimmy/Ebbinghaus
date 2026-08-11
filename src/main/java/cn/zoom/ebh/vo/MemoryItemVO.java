package cn.zoom.ebh.vo;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * @param
 * @return
 * @Date: 2025-10-22-12:40
 */
@Data
public class MemoryItemVO implements Serializable {
    private String content;
    private String hint;
}
