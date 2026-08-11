package cn.zoom.ebh.vo;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-12-30-12:44
 */
@Data
public class EditCategoryDetailVO implements Serializable {

    private String name;

    private String iconUrl;

    private String details;
}
