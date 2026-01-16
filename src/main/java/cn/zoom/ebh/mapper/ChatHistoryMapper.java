package cn.zoom.ebh.mapper;

import cn.zoom.ebh.entity.ChatHistory;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * @program: 大麦-ai智能服务项目。 添加 阿星不是程序员 微信，添加时备注 ai 来获取项目的完整资料 
 * @description: 聊天记录 mapper 接口
 * @author: 阿星不是程序员
 **/
@Mapper
public interface ChatHistoryMapper extends BaseMapper<ChatHistory> {
}
