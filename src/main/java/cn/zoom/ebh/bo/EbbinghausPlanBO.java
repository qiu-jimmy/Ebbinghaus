package cn.zoom.ebh.bo;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * @param
 * @return
 * @Date: 2025-10-21-17:43
 */
@Data
public class EbbinghausPlanBO implements Serializable {
    private String reviewDates; // ”2025-10-16,2025-10-16,2025-10-17“
    // 4. 定义日期格式（与字符串格式匹配：yyyy-MM-dd）
    // DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private Integer totalStages;
}
