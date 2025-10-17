package cn.zoom.ebh.bo;

import lombok.Data;

import java.io.Serializable;

/**
 * @param
 * @return
 * @Date: 2025-10-16-14:38
 */
@Data
public class UserInfo  implements Serializable {
    private String nickname;
    private String avatarUrl;
    private String signature;
}
