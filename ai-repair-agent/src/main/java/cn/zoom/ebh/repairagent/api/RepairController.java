package cn.zoom.ebh.repairagent.api;

import cn.zoom.ebh.repairagent.core.RepairOrchestrator;
import cn.zoom.ebh.repairagent.core.RepairState;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/repair/incidents")
public class RepairController {

    private final RepairOrchestrator repairOrchestrator;

    public RepairController(RepairOrchestrator repairOrchestrator) {
        this.repairOrchestrator = repairOrchestrator;
    }

    @PostMapping
    public RepairResult repair(@Valid @RequestBody IncidentRequest request) {
        try {
            return repairOrchestrator.repair(request);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, exception.getMessage(), exception);
        } catch (IllegalStateException exception) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), exception);
        }
    }

    @PostMapping("/alerts")
    public RepairResult receiveAlert(@Valid @RequestBody AlertRequest alert) {
        if (!"ERROR".equalsIgnoreCase(alert.severity()) && !"CRITICAL".equalsIgnoreCase(alert.severity())) {
            return new RepairResult(null, RepairState.REJECTED, null, null, null, null,
                    java.util.List.of(), java.util.List.of("Only ERROR and CRITICAL alerts can trigger a repair job."), null, "");
        }
        return repair(alert.toIncident());
    }
}
