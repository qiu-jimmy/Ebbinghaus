package cn.zoom.ebh.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.HashMap;

/**
 * C端用户登录
 */
@Data
public class UserLoginDTO implements Serializable {

    private String code;

    private HashMap<String, Object> userInfo;
}
