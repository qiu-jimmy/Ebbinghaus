package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.SpringAiChatMemory;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

/**
 * Spring AI聊天记忆表 mapper 接口
 * @author: 阿星不是程序员
 **/
@Mapper
public interface SpringAiChatMemoryMapper extends BaseMapper<SpringAiChatMemory> {
    /**
     * 保存用户ID
     * @param conversationId 会话ID
     * @param userId 用户ID
     */
    @Update("update spring_ai_chat_memory set user_id = #{userId} where conversation_id = #{conversationId}")
    void saveUserId(@Param("conversationId") String conversationId,@Param("userId") Long userId);
}
