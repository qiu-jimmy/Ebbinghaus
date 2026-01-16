package cn.zoom.ebh.controller;

import cn.zoom.ebh.mapper.SpringAiChatMemoryMapper;
import cn.zoom.ebh.service.SpringAiChatMemoryService;
import jakarta.annotation.Resource;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

/**
 * @param
 * @return
 * @Date: 2025-12-31-21:07
 */
@RestController
@RequestMapping("/program")
public class ProgramController {

    @Resource
    private ChatClient assistantChatClient;


//    @RequestMapping(value = "/chat", produces = "text/html;charset=utf-8")
    @RequestMapping(value = "/chat", produces = MediaType.TEXT_PLAIN_VALUE)
    public Flux<String> chat(@RequestParam("prompt") String prompt,
                             @RequestParam("chatId") String chatId) {
        
        Flux<String> content = assistantChatClient.prompt()
                .user(prompt)
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, chatId))
                .stream()
                .content();
        // 请求模型
        return content;
    }

}
