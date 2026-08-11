package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.ApiDataRecord;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: API数据记录Mapper接口
 * @author: 阿星不是程序员
 **/
@Mapper
public interface ApiDataRecordMapper extends BaseMapper<ApiDataRecord> {

    /**
     * 统计IP在指定时间范围内的违规次数
     * @param ipAddress IP地址
     * @param startTime 开始时间
     * @param endTime 结束时间
     * @return 违规次数
     */
    @Select("select count(1) from api_data_record where api_address = #{ipAddress} and create_time between #{startTime} and #{endTime}")
    int countViolationsByIpAndTimeRange(@Param("ipAddress") String ipAddress,
                                       @Param("startTime") LocalDateTime startTime,
                                       @Param("endTime") LocalDateTime endTime);

    /**
     * 查询最近的API调用记录
     * @param ipAddress IP地址
     * @param limit 限制条数
     * @return API调用记录列表
     */
    @Select("select * from api_data_record where api_address = #{ipAddress} order by create_time desc limit #{limit}")
    List<ApiDataRecord> selectRecentRecordsByIp(@Param("ipAddress") String ipAddress, @Param("limit") int limit);
}
