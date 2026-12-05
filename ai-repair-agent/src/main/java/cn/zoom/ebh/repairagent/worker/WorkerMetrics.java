package cn.zoom.ebh.repairagent.worker;

public record WorkerMetrics(
        String worker,
        long durationMs,
        long promptTokens,
        long completionTokens,
        int agentSteps
) {
    public long totalTokens() {
        if (promptTokens < 0 || completionTokens < 0) {
            return -1;
        }
        return promptTokens + completionTokens;
    }

    public static WorkerMetrics unknown(String worker, long durationMs) {
        return new WorkerMetrics(worker, durationMs, -1, -1, -1);
    }
}
