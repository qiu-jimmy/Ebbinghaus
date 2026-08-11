package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.ApiDataDto;
import com.alibaba.fastjson.JSON;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.stream.StreamMessageListenerContainer;
import org.springframework.data.redis.stream.StreamListener;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.Collections;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: Redis Stream消费者服务
 * @author: 阿星不是程序员
 **/
@Slf4j
@Service
public class RedisStreamConsumerService implements StreamListener<String, MapRecord<String, String, String>> {

    private static final String STREAM_KEY = "api-data-stream";
    private static final String CONSUMER_GROUP = "api-data-consumers";
    private static final String CONSUMER_NAME = "consumer-1";

    @Autowired
    private StringRedisTemplate stringRedisTemplate;

    @Autowired
    private ApiDataRecordService apiDataRecordService;

    private StreamMessageListenerContainer<String, MapRecord<String, String, String>> container;

    @PostConstruct
    public void init() {
        // 创建消费者组（如果不存在）
        createConsumerGroupIfNotExists();

        // 创建消息监听容器
        container = StreamMessageListenerContainer
                .create(stringRedisTemplate.getConnectionFactory());

        // 注册监听器
        StreamOffset<String> streamOffset = StreamOffset.create(STREAM_KEY, ReadOffset.lastConsumed());
        container.receive(streamOffset, this);

        // 启动容器
        container.start();
        log.info("Redis Stream consumer started for stream: {}", STREAM_KEY);
    }

    @PreDestroy
    public void destroy() {
        if (container != null && container.isRunning()) {
            container.stop();
        }
    }

    @Override
    public void onMessage(MapRecord<String, String, String> message) {
        try {
            log.debug("Received message from Redis Stream: {}", message.getId());

            // 解析消息内容
            String data = message.getValue().get("data");
            if (data != null && !data.trim().isEmpty()) {
                ApiDataDto apiDataDto = JSON.parseObject(data, ApiDataDto.class);
                if (apiDataDto != null) {
                    // 异步处理API数据和黑名单检查
                    apiDataRecordService.processApiDataAndCheckBlacklist(apiDataDto);
                }
            }

            // 确认消息已处理（这里可能需要根据Spring Boot版本调整API调用）
            try {
                stringRedisTemplate.opsForStream().acknowledge(STREAM_KEY, CONSUMER_GROUP, message.getId().getValue());
            } catch (Exception e) {
                log.warn("Failed to acknowledge message, may be using different Spring Boot version: {}", e.getMessage());
            }

        } catch (Exception e) {
            log.error("Failed to process Redis Stream message: {}", message.getId(), e);
        }
    }

    /**
     * 创建消费者组（如果不存在）
     */
    private void createConsumerGroupIfNotExists() {
        try {
            // 检查消费者组是否已存在
            if (!isConsumerGroupExists()) {
                // 创建消费者组，从流开始处开始消费
                stringRedisTemplate.opsForStream().createGroup(STREAM_KEY, ReadOffset.from("0"), CONSUMER_GROUP);
                log.info("Created Redis Stream consumer group: {}", CONSUMER_GROUP);
            }
        } catch (Exception e) {
            log.warn("Consumer group may already exist or stream doesn't exist yet: {}", e.getMessage());
        }
    }

    /**
     * 检查消费者组是否存在
     */
    private boolean isConsumerGroupExists() {
        try {
            return stringRedisTemplate.opsForStream().groups(STREAM_KEY)
                    .stream()
                    .anyMatch(group -> CONSUMER_GROUP.equals(group.groupName()));
        } catch (Exception e) {
            return false;
        }
    }
}
