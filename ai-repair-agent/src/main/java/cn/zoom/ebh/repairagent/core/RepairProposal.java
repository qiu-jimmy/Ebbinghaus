package cn.zoom.ebh.repairagent.core;

public record RepairProposal(
        String summary,
        String rootCause,
        String risk,
        String testPlan,
        String patch
) {
}
