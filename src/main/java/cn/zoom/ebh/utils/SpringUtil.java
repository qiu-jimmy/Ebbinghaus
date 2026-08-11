package cn.zoom.ebh.utils;

import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;


/**
 * @program: 极度真实还原大麦网高并发实战项目。 添加 阿星不是程序员 微信，添加时备注 大麦 来获取项目的完整资料 
 * @description: spring工具
 * @author: 阿星不是程序员
 **/
@Component
public class SpringUtil implements ApplicationContextInitializer<ConfigurableApplicationContext> {
    
    private static ConfigurableApplicationContext configurableApplicationContext;


    public static String getPrefixDistinctionName(){
        if (configurableApplicationContext == null) {
            return "damai"; // 返回默认值避免NPE
        }
        return configurableApplicationContext.getEnvironment().getProperty("prefix.distinction.name", "damai");
    }
    
    @Override
    public void initialize(final ConfigurableApplicationContext applicationContext) {
        configurableApplicationContext = applicationContext;
    }
}
