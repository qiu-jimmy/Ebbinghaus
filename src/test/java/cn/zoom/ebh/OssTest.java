package cn.zoom.ebh;

import cn.zoom.ebh.utils.AliOssUtil;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.UUID;

@SpringBootTest
public class OssTest {

    @Test
    void testOssUpload() {
        // 读取测试图片
        String imagePath = "C:/Users/28190/Pictures/Screenshots/屏幕截图 2025-07-23 084913.png";
        File file = new File(imagePath);

        try {
            byte[] bytes = new byte[(int) file.length()];
            FileInputStream fis = new FileInputStream(file);
            fis.read(bytes);
            fis.close();

            // 创建OSS工具
            AliOssUtil ossUtil = new AliOssUtil(
                "oss-cn-beijing.aliyuncs.com",
                "LTAI5tHBxJ9hJSbvoRAixTUh",
                "UQSxxcB6Y7fSWLsC5OWr1cYjzxTE8V",
                "abhs-xcx"
            );

            // 生成随机文件名
            String objectName = UUID.randomUUID().toString() + ".png";

            // 上传
            String url = ossUtil.upload(bytes, objectName);
            System.out.println("上传成功! URL: " + url);

        } catch (IOException e) {
            e.printStackTrace();
        }
    }
}