package cn.zoom.ebh.config.SaToken;

import cn.dev33.satoken.context.SaHolder;
import cn.dev33.satoken.filter.SaServletFilter;
import cn.dev33.satoken.interceptor.SaInterceptor;
import cn.dev33.satoken.router.SaRouter;
import cn.dev33.satoken.stp.StpUtil;
import cn.dev33.satoken.util.SaResult;
import cn.zoom.ebh.service.ApiRestrictService;
import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class SaTokenConfigure implements WebMvcConfigurer {

    @Resource
    private ApiRestrictService apiRestrictService;
        /**
         * 注册 [Sa-Token全局过滤器]
         */
        @Bean
        public SaServletFilter getSaServletFilter() {
            return new SaServletFilter()

                    // 指定 拦截路由 与 放行路由
                    .addInclude("/**").addExclude("/user/login", "/memoryCategory/icons", "/mcp", "/mcp/import-file")

                    // 认证函数: 每次请求执行
                    .setAuth(obj -> {
                        System.out.println("---------- 进入Sa-Token全局认证 -----------");
                        Long userId = StpUtil.getLoginIdAsLong();
                        String url = SaHolder.getRequest().getRequestPath();
                        HttpServletRequest request = (HttpServletRequest) SaHolder.getRequest().getSource();
                        try {
                            apiRestrictService.apiRestrict(String.valueOf(userId), url, request);
                        } catch (Exception e) {
                            System.out.println("API限制检查失败: " + e.getMessage());
                            throw new RuntimeException(e);
                        }
                        // 登录认证 -- 拦截所有路由，并排除/user/doLogin 用于开放登录
                        SaRouter.match("/**", "/user/login", () -> StpUtil.checkLogin());

                        // 更多拦截处理方式，请参考"路由拦截式鉴权"章节 */
                    })

                    // 异常处理函数：严禁直接返回 e.getMessage()，防止 Sa-Token 原始 token 泄露到前端
                    .setError(e -> {
                        System.out.println("---------- 进入Sa-Token异常处理 -----------");
                        return SaResult.code(401).setMsg("登录状态已失效，请重新登录");
                    })

                    // 前置函数：在每次认证函数之前执行（BeforeAuth 不受 includeList 与 excludeList 的限制，所有请求都会进入）
                    .setBeforeAuth(r -> {
                        // ---------- 设置一些安全响应头 ----------
                        SaHolder.getResponse()
                                // 服务器名称
                                .setServer("sa-server")
                                // 是否可以在iframe显示视图： DENY=不可以 | SAMEORIGIN=同域下可以 | ALLOW-FROM uri=指定域名下可以
                                .setHeader("X-Frame-Options", "SAMEORIGIN")
                                // 是否启用浏览器默认XSS防护： 0=禁用 | 1=启用 | 1; mode=block 启用, 并在检查到XSS攻击时，停止渲染页面
                                .setHeader("X-XSS-Protection", "1; mode=block")
                                // 禁用浏览器内容嗅探
                                .setHeader("X-Content-Type-Options", "nosniff")
                        ;
                    })
                    ;
        }

    // 注册拦截器
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // 注册 Sa-Token 拦截器，校验规则为 StpUtil.checkLogin() 登录校验。
        registry.addInterceptor(new SaInterceptor(handle -> StpUtil.checkLogin()))
                .addPathPatterns("/**")
                .excludePathPatterns("/user/login", "/memoryCategory/icons", "/mcp", "/mcp/import-file");
//                .excludePathPatterns("/**");
    }
}
