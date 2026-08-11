package cn.zoom.ebh;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EbbinghausApplication {

    public static void main(String[] args) {
        SpringApplication.run(EbbinghausApplication.class, args);
    }

}
