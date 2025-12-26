package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.MemoryCurve;
import cn.zoom.ebh.vo.CurvesAndIdVo;
import cn.zoom.ebh.vo.CurvesVO;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface MemoryCurveMapper extends BaseMapper<MemoryCurve> {
    /**
     * 获取曲线名称和间隔时间
     * @param userId
     * @return
     */
    @Select("select id, name, interval_time from memory_curves where user_id = #{userId} ORDER BY created_at DESC")
    List<CurvesAndIdVo> getCurvesNameAndIntervalTime(@Param("userId") Long userId);



    /**
     * 修改曲线名称和间隔时间
     * @param id
     * @param name
     * @param intervalTime
     */
    @Update("update memory_curves set name = #{name}, interval_time = #{intervalTime}, updated_at = #{now} where id = #{id}")
    void updateNameAndIntervalTimeById(@Param("id") Integer id, @Param("name") String name, @Param("intervalTime") String intervalTime,@Param("now") LocalDateTime now);

    /**
     * 根据用户id拿到曲线id
     * @param userId
     * @return
     */
    @Select("select id from memory_curves where user_id = #{userId} ORDER BY created_at ASC limit 1")
    Long getIdByUserId(Long userId);
}



