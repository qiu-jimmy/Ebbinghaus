package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.DailyReviewPlan;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.*;

import java.time.LocalDate;
import java.util.List;

/**
 * 每日预复习计划表 Mapper 接口
 */
@Mapper
public interface DailyReviewPlanMapper extends BaseMapper<DailyReviewPlan> {




    /**
     * 获取用户指定日期的预复习计划数量
     *
     * @param userId
     * @param now
     * @return
     */
    @Select("select count(*) from daily_review_plans where user_id = #{userId} and review_date = #{now} and is_completed = 0")
    Integer gatPlansByUserId(@Param("userId") Long userId, @Param("now") LocalDate now);

    /**
     * 获取用户指定日期的指定分类下的预复习计划数量
     *
     * @param userId
     * @param now
     * @param id
     * @return
     */
    @Select("select count(*) from daily_review_plans where user_id = #{userId} and review_date = #{now} and category_id = #{id} and is_completed = 0")
    Integer gatPlansByUserIdAndCategoryId(@Param("userId") Long userId, @Param("now") LocalDate now, @Param("id") Long id);

    /**
     * 获取用户指定日期的指定分类下的指定记忆物品的预复习计划数量
     *
     * @param userId
     * @param now
     * @return
     */
    @Select("select memory_item_id from daily_review_plans where user_id = #{userId} and review_date = #{now} and is_completed = 0")
    List<Long> getMemoryItemId(@Param("userId") Long userId, @Param("now") LocalDate now);

    @Select("select memory_item_id from daily_review_plans where user_id = #{userId} and review_date = #{day}")
    List<Long> findScheduledItemIds(@Param("userId") Long userId, @Param("day") LocalDate day);

    /**
     * 获取用户今日预复习计划数量
     * @param userId
     * @return
     */
    @Select("select count(*) from daily_review_plans where user_id = #{userId} and review_date = #{now}")
    Integer getReviewNumsPlan(@Param("userId") Long userId, @Param("now") LocalDate now);

    /**
     * 修改用户今日预复习计划完成状态
     * @param memoryItemId
     */
    @Update("update daily_review_plans set is_completed = 1 where memory_item_id = #{memoryItemId}")
    void updateIsCompletedByMemoryItemId(@Param("memoryItemId") Long memoryItemId);

    /**
     * 获取用户指定日期的指定记忆物品的预复习计划
     * @param memoryItemId
     * @param now
     * @return
     */
    @Select("select * from daily_review_plans where memory_item_id = #{memoryItemId} and review_date = #{now}")
    DailyReviewPlan getIsCompletedByMemoryItemId(@Param("memoryItemId") Long memoryItemId, @Param("now") LocalDate now);

    /**
     * 批量删除今天计划的表
     * @param collect
     */
    void deleteByMemoryItemIds(@Param("collect") List<Long> collect);


    /**
     * 更新记忆分数
     * @param id
     * @param score
     */
    @Update("update daily_review_plans set score = #{score} where id = #{id}")
    void updateScore(@Param("id") Long id, @Param("score") Integer score);

    /**
     * 修改用户今日预复习计划 tomorrow_review_flag
     * @param memoryItemId
     */
    @Update("update daily_review_plans set is_tomorrow_review = 1 where memory_item_id = #{memoryItemId}")
    void updateIsTomorrowReview(Long memoryItemId);

    @Delete("delete from daily_review_plans where memory_item_id = #{memoryItemId}")
    void deleteByMemoryItemId(Long memoryItemId);
}


