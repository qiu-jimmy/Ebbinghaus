package cn.zoom.ebh.controller;


import cn.dev33.satoken.annotation.SaCheckLogin;
import cn.dev33.satoken.stp.StpUtil;
import cn.zoom.ebh.dto.UserLoginDTO;
import cn.zoom.ebh.entity.User;
import cn.zoom.ebh.exception.LoginFailedException;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.service.UserService;
import cn.zoom.ebh.utils.AliOssUtil;
import cn.zoom.ebh.vo.MineMessageVO;
import cn.zoom.ebh.vo.MineVO;
import cn.zoom.ebh.vo.UserLoginVO;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;

import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/user")
@Slf4j
public class UserController {

    @Resource
    private UserService userService;
    @Resource
    private AliOssUtil aliOssUtil;

    /**
     * 获取我的资料页面
     */
    @GetMapping("/getMineMessage")
    public Result<MineMessageVO> getMineMessage(){
        MineMessageVO mineMessages = userService.getMineMessage();
        return Result.success(mineMessages);
    }

    /**
     * 更新用户邮箱
     * @param email
     * @return
     */
    @GetMapping("/updateEmail")
    public Result updateEmail(@RequestParam String email){
        userService.updateEmail(email);
        return Result.success();
    }
    /**
     * 更新用户个性签名
     * @param signature
     * @return
     */
    @GetMapping("/updateSignature")
    public Result updateSignature(@RequestParam String signature){
        userService.updateSignature(signature);
        return Result.success();
    }
    /**
     * 更新用户昵称
     * @param nickname
     * @return
     */
    @GetMapping("/updateNickname")
    public Result updateNickname(@RequestParam String nickname){
        userService.updateNickname(nickname);
        return Result.success();
    }
    /**
     * 更新用户头像
     * @param avatarUrl
     * @return
     */
    @GetMapping("/updateAvatarUrl")
    public Result updateAvatarUrl(@RequestParam String avatarUrl){
        userService.updateAvatarUrl(avatarUrl);
        return Result.success();
    }
    /**
     * 获取用户“我的”页面信息
     */
    @SaCheckLogin
    @PostMapping("/mine")
    public Result<MineVO> mine(){
        MineVO mineVO = userService.getMineMessages();
        return Result.success(mineVO);
    }
    /**
     * 微信登录
     * @param userLoginDTO
     * @return
     */
    @PostMapping("/login")
    public Result<UserLoginVO> login(@RequestBody UserLoginDTO userLoginDTO){
        log.info("微信用户登录：{}",userLoginDTO.getCode());

        //微信登录
        User user = userService.wxLogin(userLoginDTO);

        // 确保登录成功后再获取token
        if (!StpUtil.isLogin()) {
            throw new LoginFailedException("登录失败，无法获取token");
        }

        //为微信用户生成token
        String token = StpUtil.getTokenValue();
        log.info("微信登录成功，用户ID: {}, Token: {}", user.getId(), token);

        UserLoginVO userLoginVO = UserLoginVO.builder()
                .id(user.getId())
                .openid(user.getOpenid())
                .token(token)
                .build();
        return Result.success(userLoginVO);
    }
    /**
     * 文件上传
     * @param file
     * @return
     */
    @PostMapping("/uploadImage")
    public Result<String> upload(MultipartFile file){
        log.info("文件上传：{}",file);

        try {
            //原始文件名
            String originalFilename = file.getOriginalFilename();
            //截取原始文件名的后缀   dfdfdf.png
            String extension = originalFilename.substring(originalFilename.lastIndexOf("."));
            //构造新文件名称
            String objectName = UUID.randomUUID().toString() + extension;

            //文件的请求路径
            String filePath = aliOssUtil.upload(file.getBytes(), objectName);
            return Result.success(filePath);
        } catch (IOException e) {
            log.error("文件上传失败：{}", e);
        }

        return Result.error("文件上传失败");
    }

}
