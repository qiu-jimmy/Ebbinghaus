package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.api.IncidentRequest;

import java.nio.file.Path;

public record RepairWorkerRequest(
        String incidentId,
        IncidentRequest incident,
        Path workspace,
        String repositoryContext
) {
}
