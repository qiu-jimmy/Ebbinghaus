package cn.zoom.ebh.mapper;



import cn.zoom.ebh.entity.User;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface UserMapper extends BaseMapper<User> {

    /**
     * 根据openId查询用户
     * @param openId
     * @return
     */
    @Select("select * from users where openid = #{openId}")
    User selectByOpenId(String openId);

    /**
     * 根据用户id更新头像
     * @param avatarUrl
     * @param userId
     */
    @Select("update users set avatar_url = #{avatarUrl} where id = #{userId}")
    void updateAvatarUrlByUserId(@Param("avatarUrl") String avatarUrl, @Param("userId") Long userId);

    /**
     * 根据用户id更新昵称
     * @param nickname
     * @param userId
     */
    @Select("update users set nickname = #{nickname} where id = #{userId}")
    void updateNicknameByUserId(@Param("nickname") String nickname, @Param("userId") Long userId);

    /**
     * 根据用户id更新签名
     * @param signature
     * @param userId
     */
    @Select("update users set signature = #{signature} where id = #{userId}")
    void updateSignatureByUserId(@Param("signature") String signature, @Param("userId") Long userId);

    /**
     * 根据用户id更新邮箱
     * @param email
     * @param userId
     */
    @Select("update users set email = #{email} where id = #{userId}")
    void updateEmailByUserId(@Param("email") String email, @Param("userId") Long userId);

    @Select("select nickname from users where id = #{userId}")
    String getUserNameById(Long userId);
}
