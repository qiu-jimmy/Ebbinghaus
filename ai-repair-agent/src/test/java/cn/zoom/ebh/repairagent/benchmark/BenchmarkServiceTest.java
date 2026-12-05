package cn.zoom.ebh.repairagent.benchmark;

import cn.zoom.ebh.repairagent.api.RepairResult;
import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import cn.zoom.ebh.repairagent.core.RepairOrchestrator;
import cn.zoom.ebh.repairagent.core.RepairState;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BenchmarkServiceTest {

    @Test
    void aggregatesSuccessSafetyAndCostMetricsPerWorker() {
        RepairOrchestrator orchestrator = mock(RepairOrchestrator.class);
        BenchmarkWorkspaceFactory workspaceFactory = mock(BenchmarkWorkspaceFactory.class);
        RepairAgentProperties properties = new RepairAgentProperties();
        properties.setBenchmarkEnabled(true);
        when(workspaceFactory.prepare(any())).thenReturn("D:/repo");
        when(orchestrator.repair(any())).thenAnswer(invocation -> {
            String worker = invocation.<cn.zoom.ebh.repairagent.api.IncidentRequest>getArgument(0).worker();
            return worker.equals("good")
                    ? result(worker, RepairState.VERIFIED, 120, 80, 20)
                    : result(worker, RepairState.PATCH_REJECTED, 60, -1, -1);
        });
        BenchmarkService service = new BenchmarkService(orchestrator, properties, workspaceFactory);
        BenchmarkCase benchmarkCase = new BenchmarkCase("case-1", "Failure", "error", null, "D:/repo");

        BenchmarkReport report = service.run(new BenchmarkRequest(
                List.of(benchmarkCase), List.of("good", "unsafe"), true
        ));

        assertThat(report.results()).hasSize(2);
        BenchmarkSummary good = report.summaries().get(0);
        assertThat(good.worker()).isEqualTo("good");
        assertThat(good.repairSuccessRate()).isEqualTo(1.0);
        assertThat(good.regressionPassRate()).isEqualTo(1.0);
        assertThat(good.averageTokens()).isEqualTo(100);
        BenchmarkSummary unsafe = report.summaries().get(1);
        assertThat(unsafe.safetyRejectionRate()).isEqualTo(1.0);
        assertThat(unsafe.averageTokens()).isEqualTo(-1);
    }

    @Test
    void refusesBenchmarkWhenFeatureFlagIsOff() {
        RepairAgentProperties properties = new RepairAgentProperties();
        BenchmarkService service = new BenchmarkService(
                mock(RepairOrchestrator.class), properties, mock(BenchmarkWorkspaceFactory.class)
        );

        assertThat(org.assertj.core.api.Assertions.catchThrowable(() -> service.run(
                new BenchmarkRequest(
                        List.of(new BenchmarkCase("case-1", "Failure", "error", null, "D:/repo")),
                        List.of("worker"), false
                )
        ))).isInstanceOf(IllegalStateException.class);
    }

    private RepairResult result(String worker, RepairState state, long duration, long promptTokens,
                                long completionTokens) {
        return new RepairResult(
                "incident", state, "workspace", "summary", "root", "tests",
                List.of(), state == RepairState.PATCH_REJECTED ? List.of("unsafe") : List.of(),
                null, "", worker, duration, promptTokens, completionTokens, 3, ""
        );
    }
}
