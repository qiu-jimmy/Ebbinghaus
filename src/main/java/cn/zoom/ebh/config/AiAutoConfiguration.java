package cn.zoom.ebh.config;

import cn.zoom.ebh.advisor.ChatTypeHistoryAdvisor;
import cn.zoom.ebh.constant.CallWordConstant;
import cn.zoom.ebh.controller.AiProgram;
import cn.zoom.ebh.service.ChatTypeHistoryService;
import cn.zoom.ebh.service.SpringAiChatMemoryService;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.deepseek.DeepSeekChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.yaml.snakeyaml.scanner.Constant;

/**
 * @param
 * @return
 * @Date: 2025-12-30-18:08
 */
@Configuration
public class AiAutoConfiguration {
    @Bean
    public ChatClient titleChatClient(DeepSeekChatModel model) {
        return ChatClient
                .builder(model)
                .defaultAdvisors(
                        new SimpleLoggerAdvisor()
                )
                .build();
    }

    @Bean
    public ChatClient assistantChatClient(OpenAiChatModel model, ChatMemory chatMemory, AiProgram aiProgram,
                                          ChatTypeHistoryService chatTypeHistoryService, @Qualifier("titleChatClient")ChatClient titleChatClient) {
        return ChatClient
                .builder(model)
                .defaultSystem(CallWordConstant.SYSTEM_PROMPT)
                .defaultAdvisors(
                        new SimpleLoggerAdvisor(),
                        ChatTypeHistoryAdvisor.builder(chatTypeHistoryService).order(Ordered.HIGHEST_PRECEDENCE + 998).build(),
                        MessageChatMemoryAdvisor.builder(chatMemory).order(Ordered.HIGHEST_PRECEDENCE + 1000).build()
                )
//                .defaultTools(aiProgram)
                .build();
    }
}
