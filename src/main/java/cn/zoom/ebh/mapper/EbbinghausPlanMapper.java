package cn.zoom.ebh.mapper;

import cn.zoom.ebh.bo.MemoryItemsListBO;
import cn.zoom.ebh.entity.EbbinghausPlan;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface EbbinghausPlanMapper extends BaseMapper<EbbinghausPlan> {
    /**
     * 根据用户ID获取计划列表
     * @param userId
     * @return
     */
    @Select("SELECT review_dates FROM ebbinghaus_plans WHERE user_id = #{userId}")
    List<String> getPlansByUserId(Long userId);

    /**
     * 获取所有计划
     * @return
     */
    @Select("SELECT * FROM ebbinghaus_plans")
    List<EbbinghausPlan> getAllEbbinghausPlan();


    /**
     * 获取当前阶段和总阶段
     * @param userId
     * @return
     */
    @Select("SELECT current_stage, total_stages FROM ebbinghaus_plans WHERE user_id = #{userId} AND memory_item_id = #{id}")
    MemoryItemsListBO getCurrentStageAndTotalStages(@Param("userId") Long userId, @Param("id") Long id);

    /**
     * 根据记忆内容ID删除计划
     * @param memoryItemId
     */
    @Delete("DELETE FROM ebbinghaus_plans WHERE memory_item_id = #{memoryItemId}")
    void deleteByMemoryItemId(Long memoryItemId);

    /**
     * 根据记忆内容ID获取计划
     * @param memoryItemId
     * @return
     */
    @Select("SELECT * FROM ebbinghaus_plans WHERE memory_item_id = #{memoryItemId}")
    EbbinghausPlan getPlanByMemoryItemId(Long memoryItemId);


    /**
     * 根据用户ID获取计划
     * @param userId
     * @return
     */
    @Select("SELECT * FROM ebbinghaus_plans WHERE user_id = #{userId}")
    List<EbbinghausPlan> getEbbinghausPlanByUserId(Long userId);

    /**
     * 根据记忆内容ID集合删除计划
     * @param memoryItemIds
     */
    void deleteByMemoryItemIds(@Param("memoryItemIds") List<Long> memoryItemIds);

    /**
     * 根据userId获取计划数
     * @param userId
     * @return
     */
    @Select("select count(*) from ebbinghaus_plans where user_id = #{userId}")
    Integer getTotalNumsByUserId(Long userId);

    /**
     * 获取今天新规划数
     * @param userId
     * @return
     */
    @Select("SELECT \n" +
            "    count(*)\n" +
            "FROM \n" +
            "    ebbinghaus_plans\n" +
            "WHERE \n" +
            "    user_id = #{userId}  -- 替换为具体用户ID\n" +
            "    AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-%d 02:00:00')\n" +
            "    AND created_at < DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 1 DAY), '%Y-%m-%d 02:00:00');")
    Integer getTodayMemoryNumbers(Long userId);
}



