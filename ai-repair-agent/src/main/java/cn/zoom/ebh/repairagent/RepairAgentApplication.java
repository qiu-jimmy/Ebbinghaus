package cn.zoom.ebh.repairagent;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(RepairAgentProperties.class)
public class RepairAgentApplication {

    public static void main(String[] args) {
        SpringApplication.run(RepairAgentApplication.class, args);
    }
}
