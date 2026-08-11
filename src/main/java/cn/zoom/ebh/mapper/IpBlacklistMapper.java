package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.IpBlacklist;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;
import java.util.List;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: IP黑名单Mapper接口
 * @author: 阿星不是程序员
 **/
@Mapper
public interface IpBlacklistMapper extends BaseMapper<IpBlacklist> {

    /**
     * 根据IP地址查询黑名单记录
     * @param ipAddress IP地址
     * @return 黑名单记录
     */
    @Select("select * from ip_blacklist where ip_address = #{ipAddress} and status = 1")
    IpBlacklist selectByIpAddress(String ipAddress);

    /**
     * 检查IP是否在黑名单中（未过期）
     * @param ipAddress IP地址
     * @param now 当前时间
     * @return 是否在黑名单中
     */
    @Select("select count(1) > 0 from ip_blacklist where ip_address = #{ipAddress} and status = 1 and (ban_end_time is null or ban_end_time > #{now})")
    boolean isIpBlocked(@Param("ipAddress") String ipAddress, @Param("now") LocalDateTime now);

    /**
     * 查询已过期的黑名单记录
     * @param now 当前时间
     * @return 已过期的黑名单记录列表
     */
    @Select("select * from ip_blacklist where status = 1 and ban_end_time is not null and ban_end_time <= #{now}")
    List<IpBlacklist> selectExpiredRecords(LocalDateTime now);

    /**
     * 批量更新过期记录状态
     * @param ids 要更新的记录ID列表
     * @return 影响的行数
     */
    @Update("update ip_blacklist set status = 0, updated_at = now() where id in (${ids})")
    int batchUpdateExpiredStatus(@Param("ids") String ids);
}
