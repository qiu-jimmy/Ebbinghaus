package cn.zoom.ebh.vo;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-26-18:30
 */
@Data
public class MineMessageVO implements Serializable {
    /**
     * 用户昵称
     */
    private String nickname;

    /**
     * 头像URL
     */
    private String avatarUrl;

    /**
     * 个人签名
     */
    private String signature;

    /**
     * 邮箱
     */
    private String email;

}
