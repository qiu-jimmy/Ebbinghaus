package cn.zoom.ebh.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: API调用记录实体类
 * @author: 阿星不是程序员
 **/
@Data
@TableName("api_data_record")
public class ApiDataRecord {

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** API请求IP地址 */
    private String apiAddress;

    /** API请求路径 */
    private String apiUrl;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 调用日期时间（格式：yyyy-MM-dd） */
    private String callDayTime;

    /** 调用小时时间（格式：yyyy-MM-dd HH） */
    private String callHourTime;

    /** 调用分钟时间（格式：yyyy-MM-dd HH:mm） */
    private String callMinuteTime;

    /** 调用秒时间（格式：yyyy-MM-dd HH:mm:ss） */
    private String callSecondTime;

    /** 规则类型（1=普通规则触发，2=深度规则触发） */
    private Integer type;

    /** 创建时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    /** 更新时间 */
    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
