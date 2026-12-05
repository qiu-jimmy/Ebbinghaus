package cn.zoom.ebh.repairagent.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AlertRequest(
        @NotBlank @Size(max = 80) String source,
        @NotBlank @Size(max = 40) String severity,
        @NotBlank @Size(max = 160) String service,
        @NotBlank @Size(max = 20_000) String errorLog,
        @Size(max = 20_000) String stackTrace,
        @NotBlank String repositoryPath,
        boolean applyPatch,
        boolean commitVerifiedFix,
        boolean publishDraftPullRequest,
        @Size(max = 40) String worker
) {
    public AlertRequest(String source, String severity, String service, String errorLog, String stackTrace,
                        String repositoryPath, boolean applyPatch, boolean commitVerifiedFix,
                        boolean publishDraftPullRequest) {
        this(source, severity, service, errorLog, stackTrace, repositoryPath, applyPatch,
                commitVerifiedFix, publishDraftPullRequest, null);
    }

    public IncidentRequest toIncident() {
        return new IncidentRequest(
                "[" + source + "] " + service + " incident",
                errorLog,
                stackTrace,
                repositoryPath,
                applyPatch,
                commitVerifiedFix,
                publishDraftPullRequest,
                worker
        );
    }
}
