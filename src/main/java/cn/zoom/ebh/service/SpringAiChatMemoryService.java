package cn.zoom.ebh.service;

import cn.zoom.ebh.entity.SpringAiChatMemory;

import java.util.List;

/**
 * Spring AI聊天记忆表服务
 * @author: 阿星不是程序员
 **/
public interface SpringAiChatMemoryService {

    void save(String conversationId);
}
