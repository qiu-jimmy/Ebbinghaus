package cn.zoom.ebh.repairagent.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record IncidentRequest(
        @NotBlank @Size(max = 160) String title,
        @NotBlank @Size(max = 20_000) String errorLog,
        @Size(max = 20_000) String stackTrace,
        @NotBlank String repositoryPath,
        boolean applyPatch,
        boolean commitVerifiedFix,
        boolean publishDraftPullRequest,
        @Size(max = 40) String worker
) {
    public IncidentRequest(String title, String errorLog, String stackTrace, String repositoryPath,
                           boolean applyPatch, boolean commitVerifiedFix, boolean publishDraftPullRequest) {
        this(title, errorLog, stackTrace, repositoryPath, applyPatch, commitVerifiedFix,
                publishDraftPullRequest, null);
    }
}
