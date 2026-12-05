package cn.zoom.ebh.repairagent.worker;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RepairWorkerRegistryTest {

    @Test
    void resolvesConfiguredDefaultAndRequestedWorker() {
        RepairAgentProperties properties = new RepairAgentProperties();
        properties.setDefaultWorker("alpha");
        RepairWorker alpha = worker("alpha", true);
        RepairWorker beta = worker("beta", true);
        RepairWorkerRegistry registry = new RepairWorkerRegistry(properties, List.of(alpha, beta));

        assertThat(registry.resolve(null)).isSameAs(alpha);
        assertThat(registry.resolve("BETA")).isSameAs(beta);
        assertThat(registry.descriptors()).extracting(RepairWorkerRegistry.WorkerDescriptor::id)
                .containsExactly("alpha", "beta");
    }

    @Test
    void rejectsDisabledAndUnknownWorkers() {
        RepairAgentProperties properties = new RepairAgentProperties();
        RepairWorkerRegistry registry = new RepairWorkerRegistry(properties, List.of(worker("disabled", false)));

        assertThatThrownBy(() -> registry.resolve("disabled"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("disabled");
        assertThatThrownBy(() -> registry.resolve("missing"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unknown");
    }

    private RepairWorker worker(String id, boolean available) {
        return new RepairWorker() {
            @Override
            public String id() {
                return id;
            }

            @Override
            public boolean available() {
                return available;
            }

            @Override
            public RepairWorkerResult execute(RepairWorkerRequest request) {
                throw new UnsupportedOperationException();
            }
        };
    }
}
