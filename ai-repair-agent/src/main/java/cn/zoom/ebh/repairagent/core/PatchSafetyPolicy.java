package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
public class PatchSafetyPolicy {

    private static final List<String> HIGH_RISK_TERMS = List.of(
            "password", "secret", "api key", "access key", "token", "sa-token",
            "authentication", "authorization", "payment", "database migration"
    );

    private final RepairAgentProperties properties;

    public PatchSafetyPolicy(RepairAgentProperties properties) {
        this.properties = properties;
    }

    public List<String> incidentRisks(String text) {
        String normalized = text == null ? "" : text.toLowerCase(Locale.ROOT);
        return HIGH_RISK_TERMS.stream().filter(normalized::contains).toList();
    }

    public PatchDecision inspect(String patch) {
        if (patch == null || patch.isBlank()) {
            return new PatchDecision(false, List.of(), List.of("Model did not return a unified diff."));
        }

        Set<String> files = new LinkedHashSet<>();
        List<String> notes = new ArrayList<>();
        for (String line : patch.lines().toList()) {
            if (line.startsWith("+++ b/")) {
                files.add(line.substring(6));
            }
        }

        if (files.isEmpty()) {
            notes.add("Patch has no file headers.");
        }
        if (files.size() > properties.getMaxPatchFiles()) {
            notes.add("Patch changes more than " + properties.getMaxPatchFiles() + " files.");
        }
        if (files.stream().anyMatch(this::isForbiddenPath)) {
            notes.add("Patch attempts to modify a protected path.");
        }
        if (files.stream().anyMatch(path -> !path.startsWith("src/main/java/") && !path.startsWith("src/test/java/"))) {
            notes.add("Only Java production code and Java tests are eligible for automatic changes.");
        }
        if (files.stream().noneMatch(path -> path.startsWith("src/test/java/"))) {
            notes.add("Every automatic repair must include a regression test.");
        }

        String normalizedPatch = patch.toLowerCase(Locale.ROOT);
        if (normalizedPatch.contains("runtime.getruntime") || normalizedPatch.contains("processbuilder")) {
            notes.add("Patch introduces process execution code.");
        }
        return new PatchDecision(notes.isEmpty(), List.copyOf(files), List.copyOf(notes));
    }

    private boolean isForbiddenPath(String path) {
        String normalized = path.toLowerCase(Locale.ROOT);
        return normalized.contains("application.yml")
                || normalized.contains("application.properties")
                || normalized.startsWith("deploy/")
                || normalized.startsWith(".github/")
                || normalized.endsWith(".sql")
                || normalized.contains("config/satoken");
    }
}
