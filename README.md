# NEXUS — Next Generation Intelligence

A local-first, zero-budget research and engineering platform built around three distinct divisions:

1. **Advanced AI (`AI-001` – `AI-125`)** — Practical AI capabilities testable locally or via optional server-side model adapters.
2. **AGI Research (`AGI-001` – `AGI-145`)** — General-intelligence research programs covering reasoning, learning, memory, planning, and evaluation.
3. **ASI Safety & Research (`ASI-001` – `ASI-125`)** — Hypothetical future superintelligence research bounded strictly to alignment, oversight, safety, containment, and governance.

> **Scientific Note**: NEXUS does not claim to be AGI or ASI. Every capability carries an explicit status (`WORKING`, `PROTOTYPE`, `PLANNED`, `BLOCKED`, `UNSUPPORTED`, `HYPOTHETICAL`) backed by recorded evidence.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Node.js 22+, Express 4, TypeScript (`tsx`)
- **Database**: Local SQLite (`node:sqlite`, WAL mode, schema migrations) at `./data/nexus.db`
- **Security**: `scrypt` password hashing, SHA-256 hashed in-memory bearer sessions, parameterized SQL, Zod validation, SSRF guards, rate limiting, and audit logs

## Key Modules

- **Command Center & Division Dashboards** — Real-time SQLite capability aggregates, system health, and recent runs
- **Capability Registry** — All 395 individual AI, AGI, and ASI records with search, filters, version history, and evidence updates
- **Model Laboratory & Provider Manager** — Built-in offline Sandbox Engine, optional local Ollama probe, and optional server-side Gemini / Hugging Face adapters
- **Experiment Runner & Live Console** — Asynchronous backend execution with SSE live logs, `AbortController` cancellation, emergency stop, run comparison, and JSON export
- **Benchmark Center** — 14 repeatable evaluation suites with persisted scores, failure logs, and dataset versions
- **Knowledge Center** — Versioned research notes, safe text/md/json/csv uploads (SHA-256 verified), search, and knowledge graph view
- **Automation Workflow Builder** — Visual pipeline editor with triggers, conditions, actions, human approval gates, retries, and execution history
- **Security, Audit & Diagnostics** — Full audit trail, live memory/database diagnostics, and authenticated CSV/JSON exports

## Quick Start (Windows 11)

1. Run `setup_nexus.bat` once to install dependencies, create `.env`, and build the frontend.
2. Run `start_nexus.bat` to launch NEXUS at `http://localhost:3000`.
3. Run `health_check.bat` to check `/api/health` and execute the automated backend test suite.
4. Run `stop_nexus.bat` to stop the local server on port 3000.

## Manual Commands

```bash
npm install
npm run dev      # Start Express + Vite dev server on port 3000
npm test         # Run automated backend verification tests
npm run lint     # TypeScript type check
npm run build    # Production frontend build
```

## Optional Environment Variables

Copy `.env.example` to `.env` if you want to enable optional external services:

- `NEXUS_DB_PATH` — Custom SQLite database path (default `./data/nexus.db`)
- `OLLAMA_BASE_URL` — Local Ollama server URL (default `http://127.0.0.1:11434`)
- `GEMINI_API_KEY` — Optional server-side Gemini API key
- `HF_API_TOKEN` — Optional Hugging Face Inference token
- `SMTP_URL` — Optional SMTP URL for email verification / password resets (uses local Dev Outbox when unset)

## License

MIT
