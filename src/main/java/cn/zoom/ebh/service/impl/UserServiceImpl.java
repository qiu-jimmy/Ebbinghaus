package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.bo.UserInfo;
import cn.zoom.ebh.bo.UserStatsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.MemoryItemDTO;
import cn.zoom.ebh.dto.UserLoginDTO;
import cn.zoom.ebh.entity.MemoryCategoriesItems;
import cn.zoom.ebh.entity.MemoryCategory;
import cn.zoom.ebh.entity.MemoryCurve;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.exception.LoginFailedException;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.*;
import cn.zoom.ebh.properties.WeChatProperties;
import cn.zoom.ebh.service.MemoryItemService;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.utils.HttpClientUtil;
import cn.zoom.ebh.vo.MineMessageVO;
import cn.zoom.ebh.vo.MineVO;
import com.alibaba.fastjson.JSON;
import com.alibaba.fastjson.JSONObject;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;

import jakarta.annotation.Resource;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * @param
 * @return
 * @Date: 2025-03-15-21:32
 */
@Service
public class UserServiceImpl extends ServiceImpl<UserMapper, User> implements UserService {
    //微信服务接口地址
    public static final String WX_LOGIN = "https://api.weixin.qq.com/sns/jscode2session";

    @Resource
    private WeChatProperties weChatProperties;
    @Resource
    private UserMapper userMapper;
    @Resource
    private RedisTemplate<String, Object> redisTemplate;
    @Resource
    private CheckInRecordsMapper checkInRecordsMapper;
    @Resource
    private MemoryItemMapper memoryItemMapper;
    @Resource
    private MemoryCurveMapper memoryCurveMapper;
    @Resource
    private DailyReviewPlanMapper dailyReviewPlanMapper;
    @Resource
    private MemoryCategoryMapper memoryCategoryMapper;
    @Resource
    private EbbinghausPlanMapper ebbinghausPlanMapper;
    @Resource
    private MemoryItemService memoryItemService;

    /**
     * 微信登录
     *
     * @param userLoginDTO
     * @return
     */
    public User wxLogin(UserLoginDTO userLoginDTO) {
        String openid = getOpenid(userLoginDTO.getCode());

        //判断openid是否为空，如果为空表示登录失败，抛出业务异常
        if (openid == null) {
            throw new LoginFailedException("登录失败");
        }
        LambdaQueryWrapper<User> queryWrapper = new LambdaQueryWrapper<>();
        queryWrapper.eq(User::getOpenid, openid);
        //判断当前用户是否为新用户
        User user1 = userMapper.selectOne(queryWrapper);

        //如果是新用户，自动完成注册
        if (user1 == null) {
            User user = new User();
            user.setOpenid(openid);
            user.setNickname("记忆小萌新");
            user.setAvatarUrl("https://abhs-xcx.oss-cn-beijing.aliyuncs.com/c175545eff9695f97aeaa7a0c99cb545.jpg");
            user.setSignature("过于个性，没有签名");
            user.setEmail("");
            user.setStatus(1);
            user.setCreatedAt(LocalDateTime.now());
            user.setUpdatedAt(LocalDateTime.now());
            userMapper.insert(user);

        }
        User user = userMapper.selectOne(queryWrapper);
        StpUtil.login(user.getId());
        if (user1 == null){
            addMemoryItems();
            MemoryCurve memoryCurve = new MemoryCurve();
            memoryCurve.setUserId(user.getId());
            memoryCurve.setName("标准艾宾浩斯曲线");
            memoryCurve.setTotalStages(8);
            memoryCurve.setCreatedAt(LocalDateTime.now());
            memoryCurve.setUpdatedAt(LocalDateTime.now());
            memoryCurve.setIntervalTime("1,2,4,7,15,30,60,120");
            memoryCurveMapper.insert(memoryCurve);
            List<MemoryCategory> memoryCategories = defaultCategory(user.getId());
            memoryCategoryMapper.batchInsert(memoryCategories);
        }
        //返回这个用户对象
        return user;
    }

    private void addMemoryItems() {
        MemoryItemDTO memoryItemDTO = new MemoryItemDTO();
        memoryItemDTO.setTitle("新手快速上手指南");
        memoryItemDTO.setHint("试着先看标题与提示词回忆答案，再点击下方遮罩核对。选择「记得」进入下一复习阶段，「模糊/不记得」会重新安排巩固。");
        memoryItemDTO.setContent(
                "打开底部「计划」页即可查看已为你建好的基础分类，把不同科目的笔记分类存放，复习起来更有条理。" +
                "/!&点进分类后，使用右下角「+」就能添加新卡片；如果笔记较多，可以直接使用 Word / mcp 批量导入功能快速建卡。" +
                "/!&点击底部「我的」可以调整专属复习周期、在「内容管理」中统一管理条目；如有使用建议，可通过「反馈建议」提交。" +
                "/!&小提示：长按这条展开的内容卡片试试，可以随时重新遮盖内容，反复抽背更高效。"
        );
        memoryItemDTO.setCurveId(1L);
        memoryItemDTO.setCategoryId(1L);
        memoryItemDTO.setNeedReview(true);
        memoryItemDTO.setCreatedAt(LocalDate.from(LocalDateTime.now()));
        memoryItemService.AddMemoryItems(memoryItemDTO);

    }

    private List<MemoryCategory> defaultCategory(Long id) {
        List<MemoryCategory> categoryList = new ArrayList<>();
        MemoryCategory c1 = new MemoryCategory();
        c1.setUserId(id);
        c1.setName("错题集");
        c1.setIconUrl("icon:bookmark");
        c1.setIsOriginal(1);
        c1.setCreatedAt(LocalDateTime.now());
        c1.setUpdatedAt(LocalDateTime.now());
        categoryList.add(c1);

        MemoryCategory c2 = new MemoryCategory();
        c2.setUserId(id);
        c2.setName("政治");
        c2.setIconUrl("icon:book");
        c2.setIsOriginal(1);
        c2.setCreatedAt(LocalDateTime.now());
        c2.setUpdatedAt(LocalDateTime.now());
        categoryList.add(c2);

        MemoryCategory c3 = new MemoryCategory();
        c3.setUserId(id);
        c3.setName("英语");
        c3.setIsOriginal(1);
        c3.setCreatedAt(LocalDateTime.now());
        c3.setUpdatedAt(LocalDateTime.now());
        c3.setIconUrl("icon:globe");
        categoryList.add(c3);

        MemoryCategory c4 = new MemoryCategory();
        c4.setUserId(id);
        c4.setName("专业课");
        c4.setCreatedAt(LocalDateTime.now());
        c4.setUpdatedAt(LocalDateTime.now());
        c4.setIsOriginal(1);
        c4.setIconUrl("icon:code");
        categoryList.add(c4);
        return categoryList;
    }

    /**
     * 查看“我的”页面数据
     * @return
     */
    public MineVO getMineMessages() {
        Long userId = StpUtil.getLoginIdAsLong();
        UserInfo userInfo = getUserInfoFromCache(userId);
        Integer todayMemoryNumbers = getTodayMemoryNumbers(userId);
        UserStatsBO userStats = getUserStatsFromCache(userId);

        UserHourNumsBO userHourNums = getUserHourNumsFromCache(userId);
        MineVO mineVO = MineVO.builder()
                .nickname(userInfo.getNickname())
                .avatarUrl(userInfo.getAvatarUrl())
                .signature(userInfo.getSignature())
                .continuousDays(userStats.getContinuousDays())
                .totalDays(userStats.getTotalDays())
                .totalHours(userHourNums.getTotalHours())
                .memoryPlanned(userHourNums.getPlanedNums())
                .todayMemoryNumbers(todayMemoryNumbers)
                .todayReviewNumbers(userHourNums.getReviewNums()).build();
        return mineVO;
    }

    private Integer getTodayMemoryNumbers(Long userId) {
        String key = RedisConstants.MEMORY_NUM + userId;
        Integer cached = (Integer) redisTemplate.opsForValue().get(key);
        if (cached == null) {
            Integer num = ebbinghausPlanMapper.getTodayMemoryNumbers(userId);
            cached = num;
            redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
        }
        return cached;
    }

    /**
     * 更新用户头像
     * @param avatarUrl
     */
    public void updateAvatarUrl(String avatarUrl) {
        Long userId = getUserIdBySaToken();
        userMapper.updateAvatarUrlByUserId(avatarUrl, userId);
        String key = RedisConstants.USER_INFO_KEY + userId;
        UserInfo cached = (UserInfo) redisTemplate.opsForValue().get(key);

        if (cached != null) {
            cached.setAvatarUrl(avatarUrl);
            redisTemplate.opsForValue().set(key, cached, 2, TimeUnit.HOURS);
        }
    }

    /**
     * 更新用户昵称
     * @param nickname
     */
    public void updateNickname(String nickname) {
        Long userId = getUserIdBySaToken();
        userMapper.updateNicknameByUserId(nickname, userId);
        String key = RedisConstants.USER_INFO_KEY + userId;
        UserInfo cached = (UserInfo) redisTemplate.opsForValue().get(key);

        if (cached != null) {
            cached.setNickname(nickname);
            redisTemplate.opsForValue().set(key, cached, 2, TimeUnit.HOURS);
        }
    }

    /**
     * 更新用户签名
     * @param signature
     */
    public void updateSignature(String signature) {
        Long userId = getUserIdBySaToken();
        userMapper.updateSignatureByUserId(signature, userId);
        String key = RedisConstants.USER_INFO_KEY + userId;
        UserInfo cached = (UserInfo) redisTemplate.opsForValue().get(key);

        if (cached != null) {
            cached.setSignature(signature);
            redisTemplate.opsForValue().set(key, cached, 2, TimeUnit.HOURS);
        }
    }

    /**
     * 更新用户邮箱
     * @param email
     */
    public void updateEmail(String email) {
        Long userId = getUserIdBySaToken();
        userMapper.updateEmailByUserId(email, userId);
    }

    /**
     * 获取“我的”页面消息
     * @return
     */
    public MineMessageVO getMineMessage() {
        Long userId = getUserIdBySaToken();
        MineMessageVO mineMessage = new MineMessageVO();
        User user = userMapper.selectById(userId);
        mineMessage.setNickname(user.getNickname());
        mineMessage.setAvatarUrl(user.getAvatarUrl());
        mineMessage.setSignature(user.getSignature());
        if (user.getEmail() != null){
            mineMessage.setEmail(user.getEmail());
        }else{
            mineMessage.setEmail("");
        }
        return mineMessage;
    }

    public UserHourNumsBO getUserHourNumsFromCache(Long userId) {
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);

        if (cached == null) {
            UserHourNumsBO userHourNumsBO = new UserHourNumsBO();
            // 已规划数
            Integer MemoryItemTotalNums = ebbinghausPlanMapper.getTotalNumsByUserId(userId);
            userHourNumsBO.setPlanedNums(MemoryItemTotalNums);
            // 总时长
            BigDecimal totalHour = checkInRecordsMapper.selectTotalHourByUserId(userId);
            userHourNumsBO.setTotalHours(totalHour);
            // 预复习数
            Integer todayMemoryItems = getTodayMemoryItemNums(userId);
            userHourNumsBO.setReviewNums(todayMemoryItems);
            cached = userHourNumsBO;
            redisTemplate.opsForValue().set(key, cached, 5, TimeUnit.MINUTES);
            return cached;
        }
        return cached;
    }

    public Integer getTodayMemoryItemNums(Long userId) {
        Integer planCount = dailyReviewPlanMapper.gatPlansByUserId(userId, LocalDate.now());
        return planCount;
    }


    public UserStatsBO getUserStatsFromCache(Long userId) {
        String key = RedisConstants.USER_STATS_KEY + userId;
        UserStatsBO cached = (UserStatsBO) redisTemplate.opsForValue().get(key);

        if (cached == null) {
            UserStatsBO userStatsBO = checkInRecordsMapper.selectByUserIdOrderByDate(userId);
            if (userStatsBO != null){
                LocalDate now = LocalDate.now();
                LocalDate createdAt = userStatsBO.getCheckInDate();
                if (createdAt.isEqual(now) || createdAt.plusDays(1).isEqual(now)) {
                    userStatsBO.setContinuousDays(userStatsBO.getContinuousDays());
                    userStatsBO.setTotalDays(userStatsBO.getTotalDays());
                }else {
                    userStatsBO.setContinuousDays(0);
                    userStatsBO.setTotalDays(userStatsBO.getTotalDays());
                }
                cached = userStatsBO;
                redisTemplate.opsForValue().set(key, cached, 1, TimeUnit.HOURS);
                return cached;
            }
            userStatsBO = new UserStatsBO();
            userStatsBO.setContinuousDays(0);
            userStatsBO.setTotalDays(0);
            cached = userStatsBO;
            redisTemplate.opsForValue().set(key, cached, 1, TimeUnit.HOURS);
            return cached;
        }
        return cached;
    }

    /**
     * 用户基本信息 - 缓存2小时
     */
    private UserInfo getUserInfoFromCache(Long userId) {
        String key = RedisConstants.USER_INFO_KEY + userId;
        UserInfo cached = (UserInfo) redisTemplate.opsForValue().get(key);

        if (cached == null) {
            User user = userMapper.selectById(userId);

            UserInfo userInfo = new UserInfo();
            userInfo.setAvatarUrl(user.getAvatarUrl());
            userInfo.setNickname(user.getNickname());
            userInfo.setSignature(user.getSignature());
            cached = userInfo;
            redisTemplate.opsForValue().set(key, cached, 2, TimeUnit.HOURS);
        }
        return cached;
    }


    /**
     * 调用微信接口服务，获取微信用户的openid
     *
     * @param code
     * @return
     */
    private String getOpenid(String code) {
        //调用微信接口服务，获得当前微信用户的openid
        Map<String, String> map = new HashMap<>();

        map.put("appid", weChatProperties.getAppid());
        map.put("secret", weChatProperties.getSecret());
        map.put("js_code", code);
        map.put("grant_type", "authorization_code");
        String json = HttpClientUtil.doGet(WX_LOGIN, map);

        JSONObject jsonObject = JSON.parseObject(json);
        String openid = jsonObject.getString("openid");
        return openid;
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