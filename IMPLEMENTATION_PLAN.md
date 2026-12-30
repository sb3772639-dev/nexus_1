# NEXUS — Implementation Plan

Phases executed end-to-end with verified tests:
1. **Phase 1 — Foundation**: Project inspection, docs, Windows `.bat` scripts, `server.ts`, SQLite DB + migrations.
2. **Phase 2 — Auth & Security**: Email/password registration, `scrypt` hashing, SHA-256 hashed expiring bearer sessions, duplicate email detection, rate limiting, password reset via single-use time-limited token (with local dev outbox when SMTP is unset), RBAC (`admin` / `researcher`), user profile management.
3. **Phase 3 — Design System & Navigation**: Obsidian navy precision research UI with 16 functional screens, responsive desktop/tablet/mobile shell.
4. **Phase 4 — Capability Registry**: Seed all 395 individual database records (`AI-001`..`AI-125`, `AGI-001`..`AGI-145`, `ASI-001`..`ASI-125`) with full metadata, safety classification, test procedures, limitations, and live status/evidence updates.
5. **Phase 5 — Model Laboratory & Provider Manager**: Adapter layer supporting Local Sandbox Engine, optional server-side Gemini API (`gemini-helium`), optional local Ollama probe, and optional Hugging Face probe. No secret keys in browser UI.
6. **Phase 6 — Research Laboratory & Experiment Runner**: Real backend asynchronous job runner, persistent runs, parameter validation, cancellation via `AbortController`, reproducibility snapshots, run comparison, JSON/Markdown export.
7. **Phase 7 — Live Execution Console**: Real-time log streaming (polling/SSE) from SQLite `experiment_logs`, stage tracking, emergency stop.
8. **Phase 8 — Benchmark Center**: Repeatable evaluation suites across reasoning, math, coding, language, memory, retrieval, planning, tool use, reliability, safety, and generalization with persisted scores and failure logs.
9. **Phase 9 — Knowledge Center & Visual Automation Engine**: Research notes with version history, document upload/validation (safe text/markdown/JSON), tags, search, experiment links, lightweight knowledge graph visualization, plus visual workflow builder with trigger/action/condition/approval nodes, execution history, scheduling, retries, and stop controls.
10. **Phase 10 — Security, Audit & Diagnostics**: Complete audit log viewer, real server health/memory/DB diagnostics, backup download (SQLite/JSON export).
11. **Phase 11 — Verification & Testing**: Automated backend + auth + runner + registry + workflow integration test suite (`npm test`), TypeScript lint (`tsc --noEmit`), Vite production build (`npm run build`), live server verification.
12. **Phase 12 — Windows Packaging**: Verified `setup_nexus.bat`, `start_nexus.bat`, `stop_nexus.bat`, `health_check.bat` and docs.
