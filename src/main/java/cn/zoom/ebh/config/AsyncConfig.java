package cn.zoom.ebh.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@Configuration
@EnableAsync
public class AsyncConfig {
    
    /**
     * 单线程执行器：保证顺序处理，适合CPU密集型任务
     */
    @Bean("wordParseExecutor")
    public Executor wordParseExecutor() {
        return Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r);
            t.setName("word-parse-single");
            t.setDaemon(true);  // 守护线程，随主线程退出
            t.setPriority(Thread.NORM_PRIORITY);
            return t;
        });
    }
}