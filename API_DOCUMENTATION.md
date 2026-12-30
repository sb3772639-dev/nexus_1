# NEXUS — REST API Documentation

All protected routes require `Authorization: Bearer <token>`.

## Health & Diagnostics
- `GET /api/health` — Public health check (DB connectivity, uptime, memory RSS, capability counts, provider readiness).
- `GET /api/diagnostics` — Authenticated detailed runtime metrics, migration versions, active job count.

## Authentication
- `GET /api/auth/bootstrap-status` — Returns whether any user exists (`needsSetup`), SMTP status, and password policy.
- `POST /api/auth/register` — Register new user (`email`, `password`, `displayName`). First user becomes `admin`; subsequent users become `researcher`. Duplicate email returns `409`.
- `POST /api/auth/login` — Authenticate and issue expiring bearer session token.
- `POST /api/auth/logout` — Revoke active session token.
- `GET /api/auth/me` — Get current user profile & counts.
- `PATCH /api/auth/me` — Update display name, bio, organization.
- `POST /api/auth/change-password` — Verify current password, update to new `scrypt` hash, revoke other sessions.
- `POST /api/auth/forgot-password` — Generate single-use, 15-min password reset token into `password_resets` + `dev_outbox` (when SMTP is not configured).
- `POST /api/auth/reset-password` — Verify token and reset password atomically.
- `GET /api/auth/dev-outbox` — Local dev email testing viewer (admin/local testing only, clearly marked non-SMTP).

## Capabilities (395 Records)
- `GET /api/capabilities` — Query with `division`, `status`, `category`, `search`, `limit`, `offset`.
- `GET /api/capabilities/summary` — Counts by division and status.
- `GET /api/capabilities/:id` — Full record with version history & linked experiments.
- `PATCH /api/capabilities/:id` — Update status, notes, limitations, documentation; logs version history & audit event.
- `POST /api/capabilities/:id/verify` — Run real verification probe and record evidence.

## Models & Providers
- `GET /api/models/providers` — List configured adapters & live env availability (no secret values returned).
- `POST /api/models/providers` — Register non-secret local/custom endpoint adapter (`name`, `kind`, `endpointUrl`, `defaultModel`).
- `POST /api/models/providers/:id/test` — Real connectivity probe (Sandbox, Gemini server env, or localhost Ollama).
- `DELETE /api/models/providers/:id` — Remove custom provider adapter.
- `POST /api/models/sandbox-infer` — Execute real text/math/reasoning/safety evaluation via Sandbox or Gemini API.

## Experiments & Live Execution Console
- `GET /api/experiments` — List runs (filter by division, status, search).
- `POST /api/experiments` — Create & start real async experiment execution.
- `GET /api/experiments/:id` — Full run record, parameters, metrics, output, logs.
- `GET /api/experiments/:id/stream` — Server-Sent Events (SSE) live log stream for active runs.
- `POST /api/experiments/:id/cancel` — Cancel running task cleanly via `AbortController`.
- `DELETE /api/experiments/:id` — Remove completed experiment record.
- `POST /api/experiments/emergency-stop` — Cancel all currently running experiments & workflow runs.

## Benchmarks
- `GET /api/benchmarks/suites` — List 14 repeatable benchmark suites.
- `GET /api/benchmarks/runs` — List persisted evaluation runs.
- `POST /api/benchmarks/run` — Execute real benchmark suite against selected provider and store metrics/failures.

## Knowledge Center
- `GET /api/knowledge/notes`, `POST /api/knowledge/notes`, `PATCH /api/knowledge/notes/:id`, `DELETE /api/knowledge/notes/:id`
- `GET /api/knowledge/notes/:id/versions`
- `POST /api/knowledge/uploads` — Safe text/md/json upload (size capped, SHA-256 verified, no executable uploads).
- `GET /api/knowledge/graph` — Knowledge graph nodes and edges linking divisions, capabilities, notes, experiments.

## Automation Workflows
- `GET /api/workflows`, `POST /api/workflows`, `PATCH /api/workflows/:id`, `DELETE /api/workflows/:id`
- `POST /api/workflows/:id/run` — Execute workflow step-by-step (pauses automatically at `approval` nodes).
- `POST /api/workflows/runs/:runId/approve` — Human-in-the-loop approval or rejection to resume/stop run.
- `POST /api/workflows/runs/:runId/cancel` — Stop running workflow.
- `GET /api/workflows/runs` — Execution history.

## Audit & Exports
- `GET /api/audit` — Filterable audit log records.
- `GET /api/exports/full-report` — Download comprehensive JSON or Markdown platform report.
- `GET /api/exports/capabilities.csv` — Download all 395 capability records as CSV.
