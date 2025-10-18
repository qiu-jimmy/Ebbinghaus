package cn.zoom.ebh.service.impl;

import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.bo.UserHourNumsBO;
import cn.zoom.ebh.bo.UserInfo;
import cn.zoom.ebh.bo.UserStatsBO;
import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.UserLoginDTO;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.exception.LoginFailedException;
import cn.zoom.ebh.exception.getUserBySaTokenException;
import cn.zoom.ebh.mapper.CheckInRecordsMapper;
import cn.zoom.ebh.mapper.EbbinghausPlanMapper;
import cn.zoom.ebh.mapper.MemoryItemMapper;
import cn.zoom.ebh.mapper.UserMapper;
import cn.zoom.ebh.properties.WeChatProperties;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.utils.HttpClientUtil;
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
    private EbbinghausPlanMapper ebbinghausPlanMapper;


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
        User user = userMapper.selectOne(queryWrapper);

        //如果是新用户，自动完成注册
        if (user == null) {
            user.setOpenid(openid);
            user.setNickname("记忆小萌新");
            user.setAvatarUrl("https://am-images.oss-cn-beijing.aliyuncs.com/2596ba82-154a-4688-b84a-ff00524a95cd.jpg");
            user.setSignature("过于个性，没有签名");
            user.setEmail("");
            user.setStatus(1);
            user.setCreatedAt(LocalDateTime.now());
            user.setUpdatedAt(LocalDateTime.now());
            userMapper.insert(user);
        }
        StpUtil.login(user.getId());
        System.out.println("微信登录成功，用户ID: " + user.getId());
        System.out.println("登录状态: " + StpUtil.isLogin());
        System.out.println("Token: " + StpUtil.getTokenValue());
        //返回这个用户对象
        return user;
    }

    /**
     * 查看“我的”页面数据
     * @return
     */
    public MineVO getMineMessages() {
        // 检查是否已登录
//        if (!StpUtil.isLogin()) {
//            throw new getUserBySaTokenException("用户未登录，请先登录");
//        }
        Long userId = 1L;  //StpUtil.getLoginIdAsLong();
        UserInfo userInfo = getUserInfoFromCache(userId);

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
                .todayReviewNumbers(userHourNums.getReviewNums()).build();
        return mineVO;
    }

    /**
     * 更新用户头像
     * @param avatarUrl
     */
    public void updateAvatarUrl(String avatarUrl) {
        Long userId = getUserIdBySaToken();
        userMapper.updateAvatarUrlByUserId(avatarUrl, userId);
    }

    /**
     * 更新用户昵称
     * @param nickname
     */
    public void updateNickname(String nickname) {
        Long userId = getUserIdBySaToken();
        userMapper.updateNicknameByUserId(nickname, userId);
    }

    /**
     * 更新用户签名
     * @param signature
     */
    public void updateSignature(String signature) {
        Long userId = getUserIdBySaToken();
        userMapper.updateSignatureByUserId(signature, userId);
    }

    /**
     * 更新用户邮箱
     * @param email
     */
    public void updateEmail(String email) {
        Long userId = getUserIdBySaToken();
        userMapper.updateEmailByUserId(email, userId);
    }

    private UserHourNumsBO getUserHourNumsFromCache(Long userId) {
        String key = RedisConstants.USER_DAILY_KEY + userId;
        UserHourNumsBO cached = (UserHourNumsBO) redisTemplate.opsForValue().get(key);

        if (cached == null) {
            UserHourNumsBO userHourNumsBO = new UserHourNumsBO();
            // 已规划数
            Integer MemoryItemTotalNums = memoryItemMapper.getTotalNumsByUserId(userId);
            userHourNumsBO.setPlanedNums(MemoryItemTotalNums);
            // 总时长
            BigDecimal totalHour = checkInRecordsMapper.selectTotalHourByUserId(userId);
            userHourNumsBO.setTotalHours(totalHour);
            // 预复习数
            Integer todayMemoryItems = getTodayMemoryItemNums(userId);
            userHourNumsBO.setReviewNums(todayMemoryItems);
            cached = userHourNumsBO;
            redisTemplate.opsForValue().set(key, cached, 30, TimeUnit.MINUTES);
            return cached;
        }
        return cached;
    }

    public Integer getTodayMemoryItemNums(Long userId) {
        List<String> plans = ebbinghausPlanMapper.getPlansByUserId(userId);
        Integer todayMemoryItemNums = 0;
        if (plans.size() == 0 || plans == null){
            return todayMemoryItemNums;
        }
        for (String plan : plans) {
            // 2. 分割为日期数组（按逗号分割）
            String[] datas = plan.split(",");
            // 3. 获取今天的日期（LocalDate不包含时间，适合日期比对）
            LocalDate today = LocalDate.now();
            // 4. 定义日期格式（与字符串格式匹配：yyyy-MM-dd）
            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
            for (String dateStrItem : datas) {
                try {
                    // 将字符串转换为LocalDate对象
                    LocalDate date = LocalDate.parse(dateStrItem, formatter);

                    // 比对逻辑
                    if (date.isEqual(today)) {
                        todayMemoryItemNums++;
                        break;
                    }
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
            }
        }
        return todayMemoryItemNums;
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