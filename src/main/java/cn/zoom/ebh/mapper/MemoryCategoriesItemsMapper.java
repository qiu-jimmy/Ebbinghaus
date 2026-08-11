package cn.zoom.ebh.mapper;

import cn.zoom.ebh.bo.MemoryItemsBO;
import cn.zoom.ebh.dto.MemoryItemsDTO;
import cn.zoom.ebh.entity.MemoryCategoriesItems;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 记忆内容和分类关联表 Mapper 接口
 * 
 * @author Ebbinghaus
 * @since 2024-01-01
 */
@Mapper
public interface MemoryCategoriesItemsMapper extends BaseMapper<MemoryCategoriesItems> {

    /**
     * 获取收藏数量
     * @param userId
     * @param id
     * @return
     */
    @Select("select count(*) from memory_categories_items where user_id = #{userId} and category_id = #{id}")
    Integer getCollectNum(@Param("userId") Long userId, @Param("id") Long id);


    /**
     * 删除分类
     * @param userId
     * @param deleteCategoryID
     * @return
     */
    @Select("select * from memory_categories_items where user_id = #{userId} and category_id = #{deleteCategoryID}")
    List<MemoryCategoriesItems> selectByCaregoryId(@Param("userId") Long userId, @Param("deleteCategoryID") Long deleteCategoryID);

    /**
     * 删除记忆内容
     * @param memoryItemId
     */
    @Insert("delete from memory_categories_items where items_id = #{memoryItemId}")
    void deleteByMemoryItemId(Long memoryItemId);

    /**
     * 批量添加记忆内容
     * @param memoryItemsDTO
     * @param userId
     */
    void batchAddMemoryItems(@Param("list") List<MemoryItemsBO> memoryItemsDTO, @Param("userId") Long userId);

    @Insert("insert into memory_categories_items(user_id, items_id, category_id) values(#{userId}, #{itemId}, #{memoryItemsBO.categoryId})")
    void addMemoryItem(@Param("memoryItemsBO") MemoryItemsBO memoryItemsBO, @Param("userId") Long userId, @Param("itemId") Long itemId);
}




