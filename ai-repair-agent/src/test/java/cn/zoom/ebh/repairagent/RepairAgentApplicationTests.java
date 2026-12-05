package cn.zoom.ebh.repairagent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

    @Test
    void exposesAllRepairWorkerAdapters() throws Exception {
        mockMvc.perform(get("/api/repair/incidents/workers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));
    }

    @Test
    void benchmarkEndpointIsDisabledByDefault() throws Exception {
        mockMvc.perform(post("/api/repair/benchmarks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cases": [{
                                    "id": "case-1",
                                    "title": "Failure",
                                    "errorLog": "error",
                                    "repositoryPath": "D:/ignored"
                                  }],
                                  "workers": ["codex"],
                                  "applyPatch": false
                                }
                                """))
                .andExpect(status().isUnprocessableEntity());
    }
}
