# NEXUS — Test Plan

1. **Health & DB Migrations**: Verify `/api/health` returns `200`, DB file created, all 18 tables initialized.
2. **Auth Lifecycle**:
   - Bootstrap status check.
   - Register User A (becomes `admin`), register User B (becomes `researcher`).
   - Duplicate email rejection (`409`).
   - Wrong password rejection (`401`).
   - Login, `/api/auth/me`, profile update, forgot-password -> single-use token in dev outbox -> reset-password -> old token rejected -> login with new password succeeds.
   - Logout revokes session token immediately.
3. **Capability Registry**: Confirm exact count = 395 (`125` AI + `145` AGI + `125` ASI), search/filter accuracy, status update creates version history and audit entry, verification probe attaches evidence.
4. **Experiment Runner**: Create run, poll live logs until completion, test cancellation of an in-flight run, test emergency stop.
5. **Benchmarks**: Execute deterministic benchmark suite, verify real scored output and failure details persisted.
6. **Knowledge Center**: Create note, update (creates version 2), upload text document, verify SHA-256 and knowledge graph links.
7. **Automation Workflows**: Create visual workflow containing an approval gate, run until `awaiting_approval`, approve node, confirm completion & persisted execution history.
8. **Exports & Audit**: Verify CSV/JSON export downloads and audit log entries exist for key actions.
