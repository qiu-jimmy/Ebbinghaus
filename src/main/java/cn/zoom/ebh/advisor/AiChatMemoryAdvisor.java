package cn.zoom.ebh.advisor;

import cn.zoom.ebh.service.ChatTypeHistoryService;
import cn.zoom.ebh.service.SpringAiChatMemoryService;
import com.aliyuncs.utils.StringUtils;
import io.opentracing.Span;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.api.Advisor;
import org.springframework.ai.chat.client.advisor.api.AdvisorChain;
import org.springframework.ai.chat.client.advisor.api.BaseAdvisor;
import org.springframework.ai.chat.client.advisor.api.BaseChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.core.Ordered;
import reactor.core.scheduler.Scheduler;

import java.util.Objects;

/**
 * @param
 * @return
 * @Date: 2026-01-02-13:07
 */
@Slf4j
public class AiChatMemoryAdvisor implements BaseChatMemoryAdvisor {

    private final String defaultConversationId;

    private final Integer order;

    private final SpringAiChatMemoryService springAiChatMemoryService;

    private AiChatMemoryAdvisor(String defaultConversationId, SpringAiChatMemoryService springAiChatMemoryService, Integer order) {

        if (StringUtils.isEmpty(defaultConversationId)) {
            throw new IllegalArgumentException("defaultConversationId cannot be empty");
        }
        if (Objects.isNull(springAiChatMemoryService)) {
            throw new IllegalArgumentException("chatHistoryService cannot be null");
        }
        if (Objects.isNull(order)) {
            throw new IllegalArgumentException("order cannot be null");
        }
        this.defaultConversationId = defaultConversationId;
        this.springAiChatMemoryService = springAiChatMemoryService;
        this.order = order;
    }


    @Override
    public ChatClientRequest before(ChatClientRequest chatClientRequest, AdvisorChain advisorChain) {
        return chatClientRequest;
    }

    @Override
    public ChatClientResponse after(final ChatClientResponse chatClientResponse, AdvisorChain advisorChain) {
        String conversationId = this.getConversationId(chatClientResponse.context(), this.defaultConversationId);

        // 直接更新该conversation_id的所有记录的user_id
        springAiChatMemoryService.save(conversationId);
        log.info("Updated user_id for conversation: {}", conversationId);

        return chatClientResponse;
    }

    @Override
    public int getOrder() {
        return order;
    }
    public static AiChatMemoryAdvisor.Builder builder(SpringAiChatMemoryService springAiChatMemoryService) {
        return new AiChatMemoryAdvisor.Builder(springAiChatMemoryService);
    }

    public static final class Builder {


        private Integer order = Ordered.HIGHEST_PRECEDENCE + 99;

        private SpringAiChatMemoryService springAiChatMemoryService;

        private Builder(SpringAiChatMemoryService springAiChatMemoryService) {
            this.springAiChatMemoryService = springAiChatMemoryService;
        }



        public AiChatMemoryAdvisor.Builder chatHistoryService(SpringAiChatMemoryService springAiChatMemoryService) {
            this.springAiChatMemoryService = springAiChatMemoryService;
            return this;
        }

        public AiChatMemoryAdvisor.Builder order(Integer order) {
            this.order = order;
            return this;
        }

        public AiChatMemoryAdvisor build() {
            final String conversationId = ChatMemory.DEFAULT_CONVERSATION_ID;
            return new AiChatMemoryAdvisor(conversationId, this.springAiChatMemoryService, this.order);
        }

    }
}
