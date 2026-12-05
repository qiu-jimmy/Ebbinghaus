package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.core.RepairProposal;

public record RepairWorkerResult(
        RepairProposal proposal,
        WorkerMetrics metrics,
        String executionLog
) {
}
