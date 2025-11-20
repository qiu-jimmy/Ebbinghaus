package cn.zoom.ebh.service;




import cn.zoom.ebh.dto.UserLoginDTO;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.vo.MineMessageVO;
import cn.zoom.ebh.vo.MineVO;

import java.time.LocalDateTime;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-03-15-18:59
 */
public interface UserService{

    User wxLogin(UserLoginDTO userLoginDTO);

    MineVO getMineMessages();

    void updateAvatarUrl(String avatarUrl);

    void updateNickname(String nickname);

    void updateSignature(String signature);

    void updateEmail(String email);

    MineMessageVO getMineMessage();
}
