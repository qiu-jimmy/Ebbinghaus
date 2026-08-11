package cn.zoom.ebh.mapper;

import cn.zoom.ebh.dto.UpdateCategoryDTO;
import cn.zoom.ebh.entity.MemoryCategory;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface MemoryCategoryMapper extends BaseMapper<MemoryCategory> {
    /**
     * 获取用户记忆内容分类列表
     *
     * @param userId 用户id
     * @return 分类列表
     */
    @Select("select * from memory_categories where user_id = #{userId}")
    List<MemoryCategory> getCategoryList(Long userId);

    /**
     * 模糊查询用户记忆内容分类列表
     * @param userId 用户id
     * @param keyword 关键字
     * @return 分类列表
     */
    @Select("select * from memory_categories where user_id = #{userId} and name like concat('%',#{keyword},'%')")
    List<MemoryCategory> getCategoryListLikeName(@Param("userId") Long userId, @Param("keyword") String keyword);


    void batchInsert(List<MemoryCategory> memoryCategories);

    @Select("select name from memory_categories where id = #{categoryId}")
    String getCategoryNameById(Long categoryId);

    @Select("SELECT\n" +
            "*\n" +
            "FROM\n" +
            "    memory_categories\n" +
            "WHERE\n" +
            "    is_original = 1\n" +
            "    -- 优先模糊匹配分类名称，名称不匹配则模糊匹配分类详情（OR实现“任一匹配”逻辑）\n" +
            "    AND (name LIKE CONCAT('%', #{keyword}, '%')\n" +
            "    OR details LIKE CONCAT('%', #{keyword}, '%'))\n" +
            "-- 按收藏数降序排序（收藏数多的在前）\n" +
            "ORDER BY\n" +
            "    collection_num DESC;")
    List<MemoryCategory> searchAllCategory(String keyword);

    /**
     * 正确的插入语句：手动插入所有字段，完整映射实体属性
     */
    @Insert("INSERT INTO memory_categories (" +
            "    name," +
            "    details," +
            "    user_id," +
            "    is_original," +
            "    icon_url," +
            "    created_at," +
            "    updated_at" +
            ") VALUES (" +
            "    #{name}," +
            "    #{details}," +
            "    #{userId}," +
            "    #{isOriginal}," +
            "    #{iconUrl}," +    // 驼峰属性iconUrl → 下划线字段icon_url
            "    #{createdAt}," +  // 驼峰属性createdAt → 下划线字段created_at
            "    #{updatedAt}" +   // 驼峰属性updatedAt → 下划线字段updated_at
            ");")
// 开启自增主键返回，确保返回的Long是数据库生成的id
    @Options(useGeneratedKeys = true, keyProperty = "id", keyColumn = "id")
    Long insertMemoryCategory(MemoryCategory memoryCategory);

    @Update("UPDATE memory_categories SET name = #{name}, icon_url = #{iconUrl}, details = #{details} Where id = #{id}")
    void updateCategory(UpdateCategoryDTO updateCategoryDTO);

    @Update("UPDATE memory_categories SET collection_num = collection_num + 1 WHERE id = #{categoryId}")
    void updateCollectionNum(Long categoryId);
}



