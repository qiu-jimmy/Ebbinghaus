package cn.zoom.ebh.repairagent.core;

import cn.zoom.ebh.repairagent.config.RepairAgentProperties;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PatchSafetyPolicyTest {

    private final PatchSafetyPolicy policy = new PatchSafetyPolicy(new RepairAgentProperties());

    @Test
    void acceptsSmallJavaPatchWithRegressionTest() {
        PatchDecision decision = policy.inspect("""
                diff --git a/src/main/java/demo/PlanService.java b/src/main/java/demo/PlanService.java
                +++ b/src/main/java/demo/PlanService.java
                @@ -1 +1 @@
                -return null;
                +return plan;
                diff --git a/src/test/java/demo/PlanServiceTest.java b/src/test/java/demo/PlanServiceTest.java
                +++ b/src/test/java/demo/PlanServiceTest.java
                @@ -1 +1 @@
                +assertThat(plan).isNotNull();
                """);

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.files()).containsExactly("src/main/java/demo/PlanService.java", "src/test/java/demo/PlanServiceTest.java");
    }

    @Test
    void rejectsConfigurationAndPatchesWithoutTests() {
        PatchDecision decision = policy.inspect("""
                diff --git a/src/main/resources/application.yml b/src/main/resources/application.yml
                +++ b/src/main/resources/application.yml
                @@ -1 +1 @@
                -server.port: 8080
                +server.port: 8081
                """);

        assertThat(decision.allowed()).isFalse();
        assertThat(decision.notes()).anyMatch(note -> note.contains("protected path"));
        assertThat(decision.notes()).anyMatch(note -> note.contains("regression test"));
    }
}
