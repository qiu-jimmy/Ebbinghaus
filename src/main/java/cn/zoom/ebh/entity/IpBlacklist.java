package cn.zoom.ebh.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: IP黑名单实体类
 * @author: 阿星不是程序员
 **/
@Data
@TableName("ip_blacklist")
public class IpBlacklist {

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** IP地址 */
    private String ipAddress;

    /** 封禁原因 */
    private String banReason;

    /** 封禁开始时间 */
    private LocalDateTime banStartTime;

    /** 封禁结束时间 */
    private LocalDateTime banEndTime;

    /** 封禁状态：0-已解封，1-封禁中 */
    private Integer status;

    /** 创建时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    /** 更新时间 */
    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
