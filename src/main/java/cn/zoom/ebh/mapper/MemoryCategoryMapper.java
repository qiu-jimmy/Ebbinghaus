package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.MemoryCategory;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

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
}



