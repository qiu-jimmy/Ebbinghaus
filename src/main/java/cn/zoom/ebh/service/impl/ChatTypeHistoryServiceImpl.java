package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.entity.ChatHistory;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.ChatHistoryMapper;
import cn.zoom.ebh.service.ChatTypeHistoryService;
import cn.zoom.ebh.vo.ChatTypeHistoryVo;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * @program: 大麦-ai智能服务项目。 添加 阿星不是程序员 微信，添加时备注 ai 来获取项目的完整资料 
 * @description: 聊天记录服务类实现
 * @author: 阿星不是程序员
 **/
@Service
public class ChatTypeHistoryServiceImpl implements ChatTypeHistoryService {
    
    @Autowired
    private ChatHistoryMapper chatHistoryMapper;
    
    @Autowired 
    private ChatMemory chatMemory;

    /**
     * 保存会话记录
     * @param chatId 会话ID
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void save(String chatId){
        Long userId = 30L;
        LambdaQueryWrapper<ChatHistory> chatHistroyLambdaQueryWrapper =
                Wrappers.lambdaQuery(ChatHistory.class).eq(ChatHistory::getChatId, chatId);
        ChatHistory chatTypeHistory = chatHistoryMapper.selectOne(chatHistroyLambdaQueryWrapper);
        if (Objects.isNull(chatTypeHistory)){
            chatTypeHistory = new ChatHistory();
            chatTypeHistory.setChatId(chatId);
            chatTypeHistory.setUserId(userId);
            chatHistoryMapper.insert(chatTypeHistory);
        }
    }
    
    /**
     * 获取会话ID列表
     * @return 会话ID列表
     */
    @Override
    public List<String> getChatIdList(){
        Long userId = 30L;
        LambdaQueryWrapper<ChatHistory> chatHistroyLambdaQueryWrapper =
                Wrappers.lambdaQuery(ChatHistory.class).eq(ChatHistory::getUserId, userId);
        List<ChatHistory> chatTypeHistoryList = chatHistoryMapper.selectList(chatHistroyLambdaQueryWrapper);
        return chatTypeHistoryList.stream()
                .map(ChatHistory::getChatId)
                .toList();
    }
    
    /**
     * 删除会话记录
     * @param chatId 会话ID
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(String chatId) {
        LambdaUpdateWrapper<ChatHistory> chatHistroyLambdaUpdateWrapper =
                Wrappers.lambdaUpdate(ChatHistory.class).eq(ChatHistory::getChatId, chatId);
        chatHistoryMapper.delete(chatHistroyLambdaUpdateWrapper);
        chatMemory.clear(chatId);
    }
    
    /**
     * 获取会话
     * @param chatId 会话ID
     * @return 会话
     */
    @Override
    public ChatHistory getChatTypeHistory( String chatId) {
        LambdaQueryWrapper<ChatHistory> chatHistroyLambdaQueryWrapper =
                Wrappers.lambdaQuery(ChatHistory.class).eq(ChatHistory::getChatId, chatId);
        return chatHistoryMapper.selectOne(chatHistroyLambdaQueryWrapper);
    }
    
    @Override
    public void updateById(ChatHistory chatTypeHistory){
        chatHistoryMapper.updateById(chatTypeHistory);
    }
    
    /**
     * 获取会话ID列表
     * @return 会话ID列表
     */
    @Override
    public List<ChatTypeHistoryVo> getChatTypeHistoryList(){
        Long userId = getUserIdBySaToken();
        LambdaQueryWrapper<ChatHistory> chatHistroyLambdaQueryWrapper =
                Wrappers.lambdaQuery(ChatHistory.class).eq(ChatHistory::getUserId, userId);
        List<ChatHistory> chatTypeHistoryList = chatHistoryMapper.selectList(chatHistroyLambdaQueryWrapper);
        return chatTypeHistoryList.stream()
                .map(chatTypeHistory -> {
                    ChatTypeHistoryVo chatTypeHistoryVo = new ChatTypeHistoryVo();
                    BeanUtils.copyProperties(chatTypeHistory, chatTypeHistoryVo);
                    return chatTypeHistoryVo;
                })
                .toList();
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
