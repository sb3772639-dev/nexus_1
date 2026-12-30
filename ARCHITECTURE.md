# NEXUS — Architecture

## High-Level Topology
Single lightweight full-stack Node.js process serving both REST API (`/api/*`) and the compiled/Vite SPA on port `3000`. Ideal for 8 GB RAM laptops with zero container/microservice overhead.

```
[ React 19 SPA (Vite + Tailwind v4) ]
   │  Authorization: Bearer <opaque-session-token> (held in React memory)
   ▼
[ Express 4 Server (server.ts) ]
   ├── Auth & Session Middleware (scrypt + SHA-256 token lookup + RBAC + Rate Limiter)
   ├── Route Modules
   │    ├── /api/auth/*          (register, login, logout, me, forgot/reset password, dev outbox)
   │    ├── /api/health          (live DB, memory, uptime, provider readiness)
   │    ├── /api/capabilities/*  (395 records, search, filters, status/evidence updates, versions)
   │    ├── /api/models/*        (adapters, live Gemini / Ollama / Sandbox probes)
   │    ├── /api/experiments/*   (real async job runner, live SSE/poll logs, cancel, compare, export)
   │    ├── /api/benchmarks/*    (repeatable deterministic + model-assisted evaluation suites)
   │    ├── /api/knowledge/*     (notes, version history, safe file uploads, graph edges)
   │    ├── /api/workflows/*     (visual automation builder, runs, approval gates, cancel, retry)
   │    ├── /api/audit/*         (searchable security & action audit log)
   │    └── /api/exports/*       (full JSON/CSV/Markdown report downloads)
   └── [ SQLite (node:sqlite DatabaseSync) -> ./data/nexus.db ]
```

## Key Design Decisions
- **Parameterized SQL**: Every query uses prepared statements (`db.prepare(...).run/get/all`).
- **Real Job Runner**: Experiments execute step-by-step asynchronously inside the server event loop with `AbortController` cancellation tokens, writing timestamped logs and real computed metrics/outputs into SQLite `experiment_logs` and `experiments`.
- **No Fake Secrets**: API keys live exclusively in server `process.env`. Browser UI never renders API key input fields for cloud keys.
- **No Broken State**: Every interactive control calls a real backend API or client state reducer and surfaces confirmed errors clearly.
