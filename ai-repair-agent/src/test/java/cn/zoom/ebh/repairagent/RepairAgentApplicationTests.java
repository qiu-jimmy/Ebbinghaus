package cn.zoom.ebh.repairagent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RepairAgentApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void ignoresAlertsBelowErrorSeverityWithoutCallingTheModel() throws Exception {
        mockMvc.perform(post("/api/repair/incidents/alerts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "source": "Sentry",
                                  "severity": "INFO",
                                  "service": "ebbinghaus-api",
                                  "errorLog": "routine status message",
                                  "repositoryPath": "D:/ignored"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("REJECTED"));
    }
}
