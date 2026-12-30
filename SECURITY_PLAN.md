# NEXUS — Security & Privacy Plan

## Implemented Safeguards
1. **Password Hashing**: `crypto.scryptSync` with unique 16-byte random salt per user, verified via `crypto.timingSafeEqual`.
2. **Session Tokens**: 32-byte random opaque tokens stored solely as SHA-256 hashes in SQLite `sessions` table; held client-side in React memory and sent via `Authorization: Bearer`. Zero auth tokens stored in `localStorage`.
3. **RBAC & Data Separation**: First registered user gets `admin`; subsequent users get `researcher`. Users modify only their own notes/experiments/workflows unless `admin`.
4. **Rate Limiting**: In-memory sliding-window limiter on auth endpoints (`/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/auth/reset-password`).
5. **Parameterized Queries**: Every SQLite query uses prepared statements with bound parameters.
6. **Input Validation**: All API request bodies validated strictly via `zod`.
7. **Secrets Isolation**: Cloud API keys (`GEMINI_API_KEY`, `HF_API_TOKEN`, `SMTP_URL`) live exclusively in server `process.env`. Browser UI contains zero API key input fields and never receives secret values.
8. **SSRF Protection**: Custom provider probe endpoint strictly allows loopback Ollama (`127.0.0.1` / `localhost` port `11434`) or HTTPS public URLs explicitly excluding private IP ranges and cloud metadata (`169.254.169.254`).
9. **Safe File Uploads**: Knowledge uploads restrict MIME/extensions to `.txt`, `.md`, `.json`, `.csv`, enforce 512 KB cap, compute SHA-256 hash, and render safely as text (never raw HTML).
10. **Human Control & Emergency Stop**: Every running experiment and workflow checks an `AbortController` signal and supports immediate cancellation plus global Emergency Stop.
11. **Audit Trail**: Auth events, capability updates, experiment launches/cancellations, workflow approvals, and exports are logged in SQLite `audit_logs`.
