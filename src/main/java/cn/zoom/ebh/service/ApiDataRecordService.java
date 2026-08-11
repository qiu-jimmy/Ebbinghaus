package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.ApiDataDto;

/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料
 * @description: API数据记录服务接口
 * @author: 阿星不是程序员
 **/
public interface ApiDataRecordService {

    /**
     * 保存API数据记录
     * @param apiDataDto API数据DTO
     * @return 是否保存成功
     */
    boolean saveApiDataRecord(ApiDataDto apiDataDto);

    /**
     * 处理API数据并判断是否需要加入黑名单
     * @param apiDataDto API数据DTO
     */
    void processApiDataAndCheckBlacklist(ApiDataDto apiDataDto);
}
