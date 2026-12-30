# NEXUS — Known Blockers & External Requirements

- **SMTP Email Delivery**: Production email verification and password reset emails require configuring `SMTP_URL` in `.env`. Without SMTP, NEXUS uses the clearly labeled **Local Dev Outbox** table for safe local token testing.
- **Local LLM (Ollama)**: Optional local model inference requires installing Ollama on Windows 11 and pulling a lightweight model that fits 8 GB RAM (e.g., `llama3.2:1b` or `qwen2.5:1.5b`).
- **Gemini API Integration**: Optional cloud model execution requires `GEMINI_API_KEY` configured via server environment / Secrets panel. Local Sandbox Engine runs without any key.
- **ASI Research Items**: All `ASI-001`..`ASI-125` capabilities are intentionally bounded to `HYPOTHETICAL` or safe `PROTOTYPE` simulation records. No real superintelligence claims are made.
