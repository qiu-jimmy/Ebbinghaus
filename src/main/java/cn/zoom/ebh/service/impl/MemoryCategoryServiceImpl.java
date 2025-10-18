package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.entity.MemoryCategory;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.MemoryCategoryMapper;
import cn.zoom.ebh.mapper.MemoryItemMapper;
import cn.zoom.ebh.mapper.UserMapper;
import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.vo.MemoryCategoryVO;
import cn.zoom.ebh.vo.PlanMessageVO;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-14:57
 */
@Service
public class MemoryCategoryServiceImpl extends ServiceImpl<MemoryCategoryMapper, MemoryCategory> implements MemoryCategoryService {

    @Resource
    private MemoryCategoryMapper memoryCategoryMapper;
    @Resource
    private MemoryItemMapper memoryItemMapper;
    @Resource
    private UserServiceImpl userServiceImpl;
    /**
     * 获取记忆内容分类列表
     * @return
     */
    public List<MemoryCategoryVO> getCategoryList() {
        Long userId = getUserIdBySaToken();
        List<MemoryCategoryVO> memoryCategoryVOList = new ArrayList<MemoryCategoryVO>();
        List<MemoryCategory> memoryCategoryList = memoryCategoryMapper.getCategoryList(userId);
        for (MemoryCategory memoryCategory : memoryCategoryList) {
            MemoryCategoryVO memoryCategoryVO = new MemoryCategoryVO();
            memoryCategoryVO.setId(memoryCategory.getId());
            memoryCategoryVO.setName(memoryCategory.getName());
            memoryCategoryVO.setIconUrl(memoryCategory.getIconUrl());
            // TODO: 获取收藏数量和复习数量 and 每天给用户推送今日要复习的内容得有一个每天预复习表，此表中记录了用户每天预复习的记忆内容，每天凌晨定时生成该表数据
//            getUserStats
        }
        return memoryCategoryVOList;
    }

    /**
     * 获取计划页面信息
     * @return
     */
    public PlanMessageVO getPlanMessage() {
        PlanMessageVO planMessageVO = new PlanMessageVO();
        Long userId = getUserIdBySaToken();
        // 已规划数
        Integer MemoryItemTotalNums = memoryItemMapper.getTotalNumsByUserId(userId);
        planMessageVO.setPlanedNums(MemoryItemTotalNums);
        Integer todayMemoryItemNums = userServiceImpl.getTodayMemoryItemNums(userId);
        planMessageVO.setReviewNums(todayMemoryItemNums);
        return planMessageVO;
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
