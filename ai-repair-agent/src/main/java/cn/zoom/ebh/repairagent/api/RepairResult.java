package cn.zoom.ebh.repairagent.api;

import cn.zoom.ebh.repairagent.core.RepairState;

import java.util.List;

public record RepairResult(
        String incidentId,
        RepairState state,
        String workspace,
        String summary,
        String rootCause,
        String testPlan,
        List<String> changedFiles,
        List<String> safetyNotes,
        String pullRequestUrl,
        String validationOutput
) {
}
