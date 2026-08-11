package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.entity.SpringAiChatMemory;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.SpringAiChatMemoryMapper;
import cn.zoom.ebh.service.SpringAiChatMemoryService;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Spring AI聊天记忆表服务实现类
 * @author: 阿星不是程序员
 **/
@Slf4j
@Service
public class SpringAiChatMemoryServiceImpl implements SpringAiChatMemoryService {

    @Autowired
    private SpringAiChatMemoryMapper springAiChatMemoryMapper;



    @Override
    public void save(String conversationId) {
        Long userId = getUserIdBySaToken(); // 应该从SaToken获取，但这里先用固定值测试

        // 重试机制：确保MessageChatMemoryAdvisor已经插入记录
        int maxRetries = 5;
        int retryCount = 0;

        while (retryCount < maxRetries) {
            try {
                // 检查是否有记录需要更新
                List<SpringAiChatMemory> existingRecords = springAiChatMemoryMapper.selectList(
                    Wrappers.lambdaQuery(SpringAiChatMemory.class)
                        .eq(SpringAiChatMemory::getConversationId, conversationId)
                        .isNull(SpringAiChatMemory::getUserId)
                );

                if (!existingRecords.isEmpty()) {
                    // 更新所有该conversation_id且user_id为null的记录
                    springAiChatMemoryMapper.saveUserId(conversationId, userId);
                    log.info("Successfully updated user_id={} for conversation={}, affected records: {}",
                            userId, conversationId, existingRecords.size());
                    break;
                } else if (retryCount == 0) {
                    // 第一次没有找到记录，等待一下再试
                    Thread.sleep(200);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception e) {
                log.error("Failed to update user_id for conversation: {}", conversationId, e);
            }

            retryCount++;
            if (retryCount < maxRetries) {
                try {
                    Thread.sleep(100 * retryCount); // 递增延迟
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }

        if (retryCount >= maxRetries) {
            log.warn("Failed to update user_id for conversation: {} after {} retries", conversationId, maxRetries);
        }
    }
    private Long getUserIdBySaToken(){
        // 检查是否已登录
        if (!StpUtil.isLogin()) {
            throw new getUserBySaTokenException("用户未登录，请先登录");
        }
        Long userId = StpUtil.getLoginIdAsLong();

        return userId;
    }
}
