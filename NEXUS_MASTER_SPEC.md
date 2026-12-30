# NEXUS — Master Specification

## Vision
NEXUS (Next Generation Intelligence) is a local-first, zero-budget research and engineering platform uniting three distinct divisions under one auditable application:
1. **Advanced AI (`AI-001` – `AI-125`)**: Practical capabilities testable today.
2. **AGI Research (`AGI-001` – `AGI-145`)**: General-purpose intelligence research programs (memory, reasoning, planning, adaptation, metacognition).
3. **ASI Research (`ASI-001` – `ASI-125`)**: Hypothetical future superintelligence research focused on alignment, oversight, safety, containment, and governance.

## Scientific Honesty Mandate
- NEXUS does **not** claim to be AGI or ASI.
- Capabilities use strict status taxonomy: `NOT_STARTED`, `PLANNED`, `IN_PROGRESS`, `PROTOTYPE`, `TESTING`, `WORKING`, `BLOCKED`, `UNSUPPORTED`, `HYPOTHETICAL`.
- A capability is only marked `WORKING` when backed by real passing execution evidence.
- All ASI entries remain `HYPOTHETICAL` or `PROTOTYPE` (bounded safety simulations only).
- No unrestricted self-replication, uncontrolled self-modification, credential harvesting, or arbitrary host code execution is ever permitted.

## Runtime & Zero-Budget Stack (Windows 11 / 8 GB RAM Compatible)
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Lucide icons.
- **Backend**: Node.js 22+ + Express + TypeScript (`server.ts` via `tsx`).
- **Database**: Built-in `node:sqlite` (`DatabaseSync`) storing data locally at `./data/nexus.db` with WAL journaling, foreign keys, and schema migrations. Zero paid cloud database required.
- **Optional Model Providers**: Server-side Gemini API (`@google/genai` via `GEMINI_API_KEY`), local Ollama (`http://127.0.0.1:11434`), Hugging Face Inference (`HF_API_TOKEN`), plus a built-in deterministic **Local Sandbox Execution Engine** so every experiment and benchmark works out of the box without any API key or billing card.
