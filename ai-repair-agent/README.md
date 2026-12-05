# AI Repair Agent

An independent, guarded incident-to-patch control plane for the Ebbinghaus backend. It accepts production incidents, delegates repository investigation to a selectable repair worker, validates the resulting Git diff, runs Maven regression tests in an isolated clone, and can publish a GitHub draft pull request.

## Architecture

```text
Alert / incident
      |
Spring Boot RepairOrchestrator                 control plane
      |
RepairWorker SPI
      +-- legacy-openai       one-shot compatible API
      +-- codex               Codex headless CLI
      +-- openhands           OpenHands Agent SDK bridge
      +-- deepseek-harness    DeepSeek Harness headless profile
      |
secondary worker clone                         execution plane
      |
candidate Git diff + metrics + execution log
      |
PatchSafetyPolicy -> git apply --check -> mvn test -> draft PR
```

External workers never edit the control-plane workspace directly. Each worker receives a second isolated Git clone. The control plane derives a diff against the clone's original revision and treats it as untrusted input.

## Safety defaults

- Only `src/main/java` and `src/test/java` may change.
- Every repair must include a Java regression test.
- Configuration, deployment, authentication, SQL, migrations, and GitHub workflow files are rejected.
- Agent-created files outside the Java allowlist are visible in the diff and cause rejection.
- Worker processes receive a reduced environment instead of the full server environment.
- Patch application, commits, benchmark execution, and remote publishing use separate server-side feature flags.
- Remote publishing always uses an `agent/repair-*` branch and a draft PR. It never pushes to `main`.

## Worker SPI

All integrations implement:

```java
public interface RepairWorker {
    String id();
    boolean available();
    RepairWorkerResult execute(RepairWorkerRequest request);
}
```

Select a worker with the optional `worker` field on an incident. Requests that omit it use `REPAIR_AGENT_DEFAULT_WORKER`.

List registered workers and availability:

```http
GET /api/repair/incidents/workers
```

## Configuration

### Legacy OpenAI-compatible worker

```powershell
$env:REPAIR_AGENT_DEFAULT_WORKER = "legacy-openai"
$env:REPAIR_AGENT_MODEL_BASE_URL = "https://provider.example/v1"
$env:REPAIR_AGENT_MODEL_API_KEY = "worker-scoped-key"
$env:REPAIR_AGENT_MODEL_NAME = "coding-model"
```

### Codex worker

Install Codex and authenticate it with a dedicated low-privilege account or key.

```powershell
$env:REPAIR_AGENT_CODEX_ENABLED = "true"
$env:REPAIR_AGENT_CODEX_EXECUTABLE = "codex"
$env:REPAIR_AGENT_CODEX_API_KEY = "worker-scoped-key"
$env:REPAIR_AGENT_CODEX_MODEL = "optional-model-override"
```

The default invocation is `codex exec --ephemeral --ignore-user-config --ignore-rules --json --sandbox workspace-write --skip-git-repo-check <task>`.

### DeepSeek Harness worker

Install `dsh` and configure its headless profile.

```powershell
$env:REPAIR_AGENT_DEEPSEEK_HARNESS_ENABLED = "true"
$env:REPAIR_AGENT_DEEPSEEK_HARNESS_EXECUTABLE = "dsh"
$env:REPAIR_AGENT_DEEPSEEK_API_KEY = "worker-scoped-key"
$env:REPAIR_AGENT_DEEPSEEK_MODEL = "your-deepseek-model"
```

The default invocation is `dsh --profile headless <task>`.

### OpenHands worker

Install the OpenHands Software Agent SDK into a dedicated Python environment. The included bridge is `scripts/openhands_worker.py`.

```powershell
$env:REPAIR_AGENT_OPENHANDS_ENABLED = "true"
$env:REPAIR_AGENT_OPENHANDS_PYTHON = "C:\path\to\python.exe"
$env:REPAIR_AGENT_OPENHANDS_SCRIPT = "D:\path\to\ai-repair-agent\scripts\openhands_worker.py"
$env:REPAIR_AGENT_OPENHANDS_API_KEY = "worker-scoped-key"
$env:REPAIR_AGENT_OPENHANDS_MODEL = "provider/model"
$env:REPAIR_AGENT_OPENHANDS_BASE_URL = "https://provider.example/v1"
```

The bridge removes model credentials from its environment before exposing terminal tools to the agent.

## Run

Start in proposal-only mode:

```powershell
$env:REPAIR_AGENT_ALLOW_PATCH_APPLY = "false"
mvn spring-boot:run
```

Submit an incident:

```powershell
$body = @{
  title = "Review plan creation returns 500"
  errorLog = "NullPointerException in MemoryItemServiceImpl"
  stackTrace = "sanitized stack trace"
  repositoryPath = "D:\path\to\Ebbinghaus"
  worker = "codex"
  applyPatch = $false
  commitVerifiedFix = $false
  publishDraftPullRequest = $false
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8091/api/repair/incidents" `
  -ContentType "application/json" `
  -Body $body
```

The response includes worker id, duration, prompt/completion tokens when reported by the provider, agent step count, retained execution log, changed files, safety decision, and regression output.

## Reproducible benchmarks

Benchmark execution is disabled by default:

```powershell
$env:REPAIR_AGENT_BENCHMARK_ENABLED = "true"
$env:REPAIR_AGENT_ALLOW_PATCH_APPLY = "true"
```

Submit a benchmark:

```http
POST /api/repair/benchmarks
Content-Type: application/json
```

Use `src/main/resources/benchmark/ebbinghaus-faults.example.json` as the request schema. A case can point to an already-broken Git repository, or define:

- `repositoryPath`: clean source repository.
- `baseRevision`: commit/tag used by every worker.
- `faultPatch`: unified diff that deterministically injects the fault.

For an injected fault, the benchmark service creates a clean clone, checks out the base revision, validates and commits the fault patch, then gives each worker an equivalent broken repository.

The report calculates per worker:

- repair success rate;
- safety rejection rate;
- regression pass rate;
- average duration;
- average token usage when the worker reports usage.

Unknown token or duration values are represented as `-1` and excluded from averages.

## Draft pull requests

Use a GitHub App or fine-grained token limited to this repository with `Contents: Read and write` and `Pull requests: Read and write`.

```powershell
$env:REPAIR_AGENT_ALLOW_REMOTE_PUBLISH = "true"
$env:REPAIR_AGENT_GITHUB_REPOSITORY = "qiu-jimmy/Ebbinghaus"
$env:REPAIR_AGENT_GITHUB_TOKEN = "github-token"
```

Keep branch protection and required CI checks enabled on `main`. A successful worker result is still only a candidate fix until deterministic policy, regression tests, CI, and human review all pass.
