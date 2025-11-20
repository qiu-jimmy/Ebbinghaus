package cn.zoom.ebh.mapper;

import cn.zoom.ebh.bo.UserStatsBO;
import cn.zoom.ebh.entity.CheckInRecords;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface CheckInRecordsMapper extends BaseMapper<CheckInRecords> {

    @Select("select total_hours from check_in_records where user_id = #{userId} order by check_in_date desc LIMIT 1")
    BigDecimal selectTotalHourByUserId(Long userId);

    @Select("select continuous_days,total_days,check_in_date from check_in_records where user_id = #{userId} order by check_in_date desc LIMIT 1")
    UserStatsBO selectByUserIdOrderByDate(Long userId);


    @Select("select * from check_in_records where user_id = #{userId} order by check_in_date desc LIMIT 1")
    CheckInRecords selectAllByUserIdOrderByDate(Long userId);

    /**
     * 获取签到记录
     * @param userId
     * @return
     */
    @Select("select check_in_date from check_in_records where user_id = #{userId}")
    List<LocalDate> allSign(Long userId);

    /**
     * 获取最近一次签到
     * @param userId
     * @return
     */
    @Select("SELECT * FROM check_in_records WHERE user_id = #{userId} AND check_in_date IN (CURDATE(), CURDATE() - INTERVAL 1 DAY) ORDER BY created_at DESC LIMIT 1")
    CheckInRecords RecentCheck(Long userId);
}


