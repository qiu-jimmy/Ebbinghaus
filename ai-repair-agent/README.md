# AI Repair Agent

This module is intentionally independent from the production Ebbinghaus backend. It receives an incident or an ERROR/CRITICAL alert, asks an OpenAI-compatible model for a low-risk Java patch, validates the patch in a cloned workspace, runs Maven tests, creates a sandbox commit, and can publish a GitHub draft pull request.

## Safety defaults

- The model must classify a proposal as `LOW` risk.
- Only `src/main/java` and `src/test/java` can be changed.
- A regression test is mandatory.
- Configuration, deployment, authentication, SQL, and database migrations are rejected.
- Patch application, local commits, and remote publishing each need a separate server-side opt-in flag.
- A remote repair always goes to an `agent/repair-*` branch and opens a draft pull request; it never pushes to `main`.

## Run

```powershell
$env:REPAIR_AGENT_MODEL_BASE_URL = "https://your-openai-compatible-api/v1"
$env:REPAIR_AGENT_MODEL_API_KEY = "your-key"
$env:REPAIR_AGENT_MODEL_NAME = "your-model"
$env:REPAIR_AGENT_ALLOW_PATCH_APPLY = "true"
$env:REPAIR_AGENT_ALLOW_COMMIT = "true"
mvn spring-boot:run
```

Run this command from `ai-repair-agent`.

## Trigger an incident

```powershell
$body = @{
  title = "Review plan creation returns 500"
  errorLog = "NullPointerException in MemoryItemServiceImpl"
  stackTrace = "..."
  repositoryPath = "D:\\艾宾浩斯记忆助手备份\\Ebbinghaus"
  applyPatch = $false
  commitVerifiedFix = $false
  publishDraftPullRequest = $false
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:8091/api/repair/incidents" -ContentType "application/json" -Body $body
```

Start with `applyPatch=false`: it produces a reviewed patch proposal and workspace without changing any code. Set `applyPatch=true` only after the returned proposal looks safe. Set `commitVerifiedFix=true` only after tests pass and you want a sandbox commit.

## Enable draft pull requests

Use a GitHub App or a fine-grained token limited to this repository with `Contents: Read and write` and `Pull requests: Read and write`. Do not grant administration permission.

```powershell
$env:REPAIR_AGENT_ALLOW_REMOTE_PUBLISH = "true"
$env:REPAIR_AGENT_GITHUB_REPOSITORY = "qiu-jimmy/Ebbinghaus"
$env:REPAIR_AGENT_GITHUB_TOKEN = "github-token"
```

Set `publishDraftPullRequest=true` in the request only after branch protection is active on `main`.
