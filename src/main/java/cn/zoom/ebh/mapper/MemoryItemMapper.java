package cn.zoom.ebh.mapper;

import cn.zoom.ebh.bo.MemoryItemsBO;
import cn.zoom.ebh.dto.EditMemoryItemDTO;
import cn.zoom.ebh.entity.MemoryItem;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface MemoryItemMapper extends BaseMapper<MemoryItem> {
//    /**
//     * 根据用户ID获取记忆数量
//     * @param userId
//     * @return
//     */
//    @Select("SELECT COUNT(*) FROM memory_items WHERE user_id = #{userId}")
//    Integer getTotalNumsByUserId(@Param("userId") Long userId);

    /**
     * 根据用户ID和分类ID获取记忆内容
     * @param userId
     * @param categoryId
     * @return
     */
    @Select("SELECT * FROM memory_items WHERE user_id = #{userId} AND category_id = #{categoryId}  ORDER BY status DESC, created_at desc")
    List<MemoryItem> selectByIdAndCategoryId(@Param("userId") Long userId,@Param("categoryId") Long categoryId);

    /**
     * 根据用户ID和分类ID和关键字模糊搜索记忆内容
     * @param userId
     * @param categoryId
     * @param keyword
     * @return
     */
    @Select("SELECT * FROM memory_items WHERE user_id = #{userId} AND category_id = #{categoryId} AND status = 1 AND title Like concat('%',#{keyword},'%')")
    List<MemoryItem> selectByIdAndCategoryIdLikeName(@Param("userId") Long userId,@Param("categoryId") Long categoryId,@Param("keyword") String keyword);

    /**
     * 更新记忆内容状态
     * @param memoryItemId
     * @param status
     */
    @Update("UPDATE memory_items SET status = #{status} WHERE id = #{memoryItemId}")
    void updateStaxtus(@Param("memoryItemId") Long memoryItemId, @Param("status") Integer status);

    /**
     * 修改记忆内容
     * @param editMemoryItemDTO
     */
    @Update("UPDATE memory_items SET title = #{title}, content = #{content}, hint = #{hint} WHERE id = #{memoryItemId}")
    void updateMemoryDetailsItemById(EditMemoryItemDTO editMemoryItemDTO);

    void batchAddMemoryItems(@Param("list") List<MemoryItemsBO> memoryItemsDTO, @Param("userId") Long userId);

    @Select("SELECT * FROM memory_items WHERE user_id = #{userId}")
    List<MemoryItem> getAllMemoryItem(Long userId);

    void updateStatusBatch(@Param("ids") List<Long> ids);
}



