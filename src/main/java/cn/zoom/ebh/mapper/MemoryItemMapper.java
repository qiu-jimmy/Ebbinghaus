package cn.zoom.ebh.mapper;

import cn.zoom.ebh.bo.MemoryItemsBO;
import cn.zoom.ebh.dto.CategoryDetailsVO;
import cn.zoom.ebh.dto.EditMemoryItemDTO;
import cn.zoom.ebh.entity.MemoryItem;
import cn.zoom.ebh.vo.CategoryDetailVO;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.*;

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

    @Select("SELECT *,\n" +
            "    IF(\n" +
            "        title REGEXP '^[0-9]+',\n" +
            "        CAST(SUBSTRING(title, 1, REGEXP_INSTR(title, '[^0-9]') - 1) AS UNSIGNED),\n" +
            "        0\n" +
            "    ) AS num_prefix -- 非数字开头的标题，数字前缀记为0\n" +
            "FROM memory_items WHERE user_id = #{userId}\n" +
            "ORDER BY\n" +
            "    -- 场景1：纯中文标题（优先级最高）- 中文拼音排序\n" +
            "    CASE\n" +
            "        WHEN title REGEXP '^[\\u4e00-\\u9fa5]+$' THEN CONVERT(title USING gbk) COLLATE gbk_chinese_ci\n" +
            "    END DESC,\n" +
            "    -- 场景2：混合内容（优先级中间）- 先数字前缀数值排序，再后续内容拼音排序\n" +
            "    -- 2.1 先按数字前缀数值升序（1<2<...<10<11<111）\n" +
            "    num_prefix ASC,\n" +
            "    -- 2.2 再按完整标题拼音排序（处理数字前缀相同的场景，如「1、A」<「1、B」）\n" +
            "    CONVERT(title USING gbk) COLLATE gbk_chinese_ci ASC,\n" +
            "    -- 场景3：纯数字标题（优先级最低）- 数值大小排序\n" +
            "    CASE\n" +
            "        WHEN title REGEXP '^[0-9]+(\\.[0-9]+)?$' THEN CAST(title AS DECIMAL(20, 6))\n" +
            "    END ASC;")
    List<MemoryItem> getAllMemoryItem(Long userId);

    void updateStatusBatch(@Param("ids") List<Long> ids);

    /**
     * 根据分类ID获取所有记忆内容 排序规则：根据标题名称智能排序（如果全都是中文则按中文拼音排序，前面几个字一样则依次用后面的中文拼音排序，如果数字则用数字排序等）
     * @param categoryId
     * @return
     */

    @Select("SELECT\n" +
            "    CAST(id AS CHAR) as id,\n" +
            "    title,\n" +
            "    -- 辅助列：提取标题开头的连续数字前缀，转换为无符号整数（用于数值排序）\n" +
            "    IF(\n" +
            "        title REGEXP '^[0-9]+',\n" +
            "        CAST(SUBSTRING(title, 1, REGEXP_INSTR(title, '[^0-9]') - 1) AS UNSIGNED),\n" +
            "        0\n" +
            "    ) AS num_prefix -- 非数字开头的标题，数字前缀记为0\n" +
            "FROM\n" +
            "    memory_items\n" +
            "WHERE\n" +
            "    (category_id = #{categoryId} OR #{categoryId} IS NULL)\n" +
            "ORDER BY\n" +
            "    -- 场景1：纯中文标题（优先级最高）- 中文拼音排序\n" +
            "    CASE\n" +
            "        WHEN title REGEXP '^[\\u4e00-\\u9fa5]+$' THEN CONVERT(title USING gbk) COLLATE gbk_chinese_ci\n" +
            "    END DESC,\n" +
            "    -- 场景2：混合内容（优先级中间）- 先数字前缀数值排序，再后续内容拼音排序\n" +
            "    -- 2.1 先按数字前缀数值升序（1<2<...<10<11<111）\n" +
            "    num_prefix ASC,\n" +
            "    -- 2.2 再按完整标题拼音排序（处理数字前缀相同的场景，如「1、A」<「1、B」）\n" +
            "    CONVERT(title USING gbk) COLLATE gbk_chinese_ci ASC,\n" +
            "    -- 场景3：纯数字标题（优先级最低）- 数值大小排序\n" +
            "    CASE\n" +
            "        WHEN title REGEXP '^[0-9]+(\\.[0-9]+)?$' THEN CAST(title AS DECIMAL(20, 6))\n" +
            "    END ASC;")
    List<CategoryDetailsVO> getAllMemoryItemByCategoryId(Long categoryId);

    @Select("SELECT * FROM memory_items WHERE category_id = #{categoryId}")
    List<MemoryItem> selectAllMemoryItemByCategoryId(Long categoryId);

    @Options(useGeneratedKeys = true, keyProperty = "id", keyColumn = "id")
    @Insert("INSERT INTO memory_items (title, content, hint, user_id, category_id, created_at,updated_at,status) " +
            "VALUES (#{title}, #{content}, #{hint}, #{userId}, #{categoryId}, #{createdAt}, #{updatedAt}, #{status})")
    void insertGetId(MemoryItem memoryItem);

    @Options(useGeneratedKeys = true, keyProperty = "memoryItemsBO.id", keyColumn = "id")
    @Insert("INSERT INTO memory_items (title, content, hint, user_id, category_id, created_at,updated_at,status) " +
            "VALUES (#{memoryItemsBO.title}, #{memoryItemsBO.content}, #{memoryItemsBO.hint}, #{userId}, #{memoryItemsBO.categoryId}, CURRENT_DATE(), CURRENT_DATE(), 0)")
    void addMemoryItems(@Param("memoryItemsBO") MemoryItemsBO memoryItemsBO, @Param("userId") Long userId);
}



