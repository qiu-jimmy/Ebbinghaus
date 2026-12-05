package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class RepairWorkerRegistry {

    private final RepairAgentProperties properties;
    private final Map<String, RepairWorker> workers;

    public RepairWorkerRegistry(RepairAgentProperties properties, List<RepairWorker> workers) {
        this.properties = properties;
        this.workers = new LinkedHashMap<>();
        for (RepairWorker worker : workers) {
            RepairWorker previous = this.workers.put(worker.id().toLowerCase(Locale.ROOT), worker);
            if (previous != null) {
                throw new IllegalStateException("Duplicate repair worker id: " + worker.id());
            }
        }
    }

    public RepairWorker resolve(String requestedWorker) {
        String workerId = requestedWorker == null || requestedWorker.isBlank()
                ? properties.getDefaultWorker()
                : requestedWorker;
        RepairWorker worker = workers.get(workerId.toLowerCase(Locale.ROOT));
        if (worker == null) {
            throw new IllegalArgumentException("Unknown repair worker: " + workerId);
        }
        if (!worker.available()) {
            throw new IllegalStateException("Repair worker is disabled or not configured: " + worker.id());
        }
        return worker;
    }

    public List<WorkerDescriptor> descriptors() {
        return workers.values().stream()
                .map(worker -> new WorkerDescriptor(worker.id(), worker.available()))
                .toList();
    }

    public record WorkerDescriptor(String id, boolean available) {
    }
}
