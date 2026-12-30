# NEXUS — Database Schema (SQLite via `node:sqlite`)

All tables are created idempotently through the versioned `migrations` runner in `server/db.ts`.

- **`schema_migrations`**: `(version INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)`
- **`users`**: `(id, email UNIQUE, display_name, role, bio, organization, password_hash, email_verified, created_at, updated_at)`
- **`sessions`**: `(id, user_id FK, token_hash UNIQUE, created_at, expires_at, revoked_at, user_agent)`
- **`password_resets`**: `(id, user_id FK, token_hash UNIQUE, expires_at, used_at, created_at)`
- **`dev_outbox`**: `(id, to_email, subject, body, token_preview, created_at)` — clearly labeled local dev mail sink when SMTP is unset.
- **`capabilities`**: `(id PK, division, category, name, description, requirements, dependencies, impl_status, research_status, safety_class, test_procedure, eval_method, last_result, limitations, documentation, version, updated_at)`
- **`capability_versions`**: `(id, capability_id FK, version, status, note, author_email, created_at)`
- **`providers`**: `(id PK, name, kind, endpoint_url, default_model, enabled, requires_env, notes, last_status, last_checked_at)`
- **`experiments`**: `(id PK, user_id FK, name, division, capability_id FK, provider_id, model_name, objective, parameters_json, status, stage, progress, started_at, finished_at, duration_ms, output_json, metrics_json, error_message, repro_hash, created_at)`
- **`experiment_logs`**: `(id, experiment_id FK, level, stage, message, created_at)`
- **`benchmark_runs`**: `(id PK, user_id FK, suite_id, suite_name, division, dataset_version, provider_id, model_name, status, score, max_score, metrics_json, failures_json, limitations, conditions_json, created_at)`
- **`knowledge_notes`**: `(id PK, user_id FK, title, category, tags_json, content, source_ref, experiment_id, version, created_at, updated_at)`
- **`knowledge_versions`**: `(id, note_id FK, version, content, created_at)`
- **`knowledge_uploads`**: `(id PK, user_id FK, note_id, filename, mime_type, size_bytes, content_text, sha256, created_at)`
- **`knowledge_edges`**: `(id PK, source_id, source_type, target_id, target_type, relation, created_at)`
- **`workflows`**: `(id PK, user_id FK, name, description, division, trigger_type, schedule_cron, nodes_json, edges_json, retry_limit, enabled, created_at, updated_at)`
- **`workflow_runs`**: `(id PK, workflow_id FK, user_id FK, status, current_node_id, awaiting_approval_node_id, step_results_json, logs_json, error_message, started_at, finished_at)`
- **`audit_logs`**: `(id, user_id, actor_email, action, resource_type, resource_id, status, details_json, created_at)`
