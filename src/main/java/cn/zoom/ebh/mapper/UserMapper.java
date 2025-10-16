package cn.zoom.ebh.mapper;



import cn.zoom.ebh.entity.User;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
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
}
