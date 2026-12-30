import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db, DB_FILE_PATH, initDatabase, newId } from './server/db.ts';
import {
  type AuthedRequest,
  createSession,
  hashPassword,
  logAudit,
  mapUserRow,
  rateLimit,
  requireAuth,
  sha256,
  verifyPassword,
} from './server/auth.ts';
import {
  BENCHMARK_SUITES,
  cancelExperiment,
  cancelWorkflowRun,
  emergencyStopAll,
  executeWorkflowRun,
  getActiveJobCounts,
  getGeminiClient,
  runBenchmarkSuite,
  runGeminiPrompt,
  startExperimentRun,
  validateProviderUrl,
} from './server/engine.ts';

initDatabase();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Helper to avoid crashing on malformed JSON
function asyncHandler(fn: (req: AuthedRequest, res: Response) => Promise<void> | void) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthedRequest, res)).catch(next);
  };
}

// ============================================================
// HEALTH & DIAGNOSTICS
// ============================================================

app.get('/api/health', (_req, res) => {
  const capCount = (db.prepare('SELECT COUNT(*) AS cnt FROM capabilities').get() as { cnt: number }).cnt;
  const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  const active = getActiveJobCounts();
  const mem = process.memoryUsage();
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptimeSec: Math.round(process.uptime()),
    database: {
      engine: 'sqlite (node:sqlite)',
      connected: true,
      capabilitiesSeeded: capCount,
      usersCount: userCount,
    },
    providers: {
      sandboxLocal: 'ONLINE',
      geminiConfigured: Boolean(getGeminiClient()),
      hfConfigured: Boolean(process.env.HF_API_TOKEN && process.env.HF_API_TOKEN.trim()),
      ollamaUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
      smtpConfigured: Boolean(process.env.SMTP_URL && process.env.SMTP_URL.trim()),
    },
    activeJobs: active,
    memory: {
      rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
    },
  });
});

app.get(
  '/api/diagnostics',
  requireAuth,
  asyncHandler((req, res) => {
    const migrations = db.prepare('SELECT * FROM schema_migrations ORDER BY version ASC').all();
    const dbSizeBytes = fs.existsSync(DB_FILE_PATH) ? fs.statSync(DB_FILE_PATH).size : 0;
    const tables = [
      'users', 'sessions', 'capabilities', 'capability_versions', 'providers',
      'experiments', 'experiment_logs', 'benchmark_runs', 'knowledge_notes',
      'knowledge_uploads', 'workflows', 'workflow_runs', 'audit_logs', 'dev_outbox',
    ].map((t) => ({
      table: t,
      rows: (db.prepare(`SELECT COUNT(*) AS cnt FROM ${t}`).get() as { cnt: number }).cnt,
    }));
    res.json({
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptimeSec: Math.round(process.uptime()),
      memory: {
        rssMb: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(1)),
        heapTotalMb: Number((process.memoryUsage().heapTotal / 1024 / 1024).toFixed(1)),
        heapUsedMb: Number((process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)),
      },
      databaseFileSizeKb: Number((dbSizeBytes / 1024).toFixed(1)),
      migrations,
      tables,
      activeJobs: getActiveJobCounts(),
      viewerRole: req.user?.role,
    });
  })
);

// ============================================================
// AUTHENTICATION & USER MANAGEMENT
// ============================================================

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(80),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

app.get('/api/auth/bootstrap-status', (_req, res) => {
  const cnt = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  res.json({
    needsSetup: cnt === 0,
    userCount: cnt,
    smtpConfigured: Boolean(process.env.SMTP_URL && process.env.SMTP_URL.trim()),
  });
});

app.post(
  '/api/auth/register',
  rateLimit(15, 60_000),
  asyncHandler((req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration input.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
    const role: 'admin' | 'researcher' = userCount === 0 ? 'admin' : 'researcher';
    const userId = newId('usr');
    const now = new Date().toISOString();
    const passwordHash = hashPassword(parsed.data.password);

    db.prepare(`
      INSERT INTO users (id, email, display_name, role, bio, organization, password_hash, email_verified, created_at, updated_at)
      VALUES (?, ?, ?, ?, '', '', ?, 0, ?, ?)
    `).run(userId, email, parsed.data.displayName, role, passwordHash, now, now);

    // Seed a starter approval-gated workflow & introductory knowledge note for the first user
    if (userCount === 0) {
      seedStarterWorkspace(userId);
    }

    const session = createSession(userId, String(req.headers['user-agent'] || ''));
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;

    logAudit({
      userId,
      actorEmail: email,
      action: 'AUTH_REGISTER',
      resourceType: 'user',
      resourceId: userId,
      status: 'SUCCESS',
      details: { role, emailVerified: false },
    });

    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: mapUserRow(userRow),
      notice: process.env.SMTP_URL
        ? 'Account created.'
        : 'Account created. SMTP is not configured locally, so email verification remains pending.',
    });
  })
);

function seedStarterWorkspace(userId: string): void {
  const now = new Date().toISOString();
  const noteId = newId('note');
  db.prepare(`
    INSERT INTO knowledge_notes (id, user_id, title, category, tags_json, content, source_ref, experiment_id, version, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)
  `).run(
    noteId,
    userId,
    'NEXUS Scientific Honesty & Evidence Protocol',
    'Governance',
    JSON.stringify(['protocol', 'safety', 'baseline']),
    'All capabilities in NEXUS are tracked strictly with evidence-backed statuses. Working software, bounded research prototypes, simulations, planned features, blocked integrations, and hypothetical ASI concepts are separated explicitly. No claim of AGI or ASI is permitted without reproducible external verification.',
    'NEXUS_MASTER_SPEC.md',
    now,
    now
  );
  db.prepare(
    'INSERT INTO knowledge_versions (id, note_id, version, content, created_at) VALUES (?, ?, 1, ?, ?)'
  ).run(newId('nv'), noteId, 'Initial governance protocol note.', now);

  const wfId = newId('wf');
  const starterNodes = [
    { id: 'n1', type: 'trigger', label: 'Manual Research Trigger', config: {}, x: 60, y: 120 },
    { id: 'n2', type: 'condition', label: 'Check Registry Integrity', config: { minCount: 395 }, x: 280, y: 120 },
    { id: 'n3', type: 'approval', label: 'Human Safety Review Gate', config: { requiredRole: 'researcher' }, x: 500, y: 120 },
    { id: 'n4', type: 'action', label: 'Record Summary Note', config: { action: 'create_note' }, x: 720, y: 120 },
    { id: 'n5', type: 'output', label: 'Audit & Complete', config: {}, x: 940, y: 120 },
  ];
  const starterEdges = [
    { id: 'e1', from: 'n1', to: 'n2', label: 'start' },
    { id: 'e2', from: 'n2', to: 'n3', label: 'pass' },
    { id: 'e3', from: 'n3', to: 'n4', label: 'approved' },
    { id: 'e4', from: 'n4', to: 'n5', label: 'saved' },
  ];
  db.prepare(`
    INSERT INTO workflows (id, user_id, name, description, division, trigger_type, schedule_cron, nodes_json, edges_json, retry_limit, enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'AI', 'manual', '', ?, ?, 1, 1, ?, ?)
  `).run(
    wfId,
    userId,
    'Safe Research Audit Pipeline',
    'Checks capability registry completeness, pauses for human approval, and writes an auditable Knowledge Center summary note.',
    JSON.stringify(starterNodes),
    JSON.stringify(starterEdges),
    now,
    now
  );
}

app.post(
  '/api/auth/login',
  rateLimit(20, 60_000),
  asyncHandler((req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid email and password.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined;
    if (!userRow || !verifyPassword(parsed.data.password, String(userRow.password_hash))) {
      logAudit({ actorEmail: email, action: 'AUTH_LOGIN', resourceType: 'session', status: 'DENIED' });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const session = createSession(String(userRow.id), String(req.headers['user-agent'] || ''));
    logAudit({
      userId: String(userRow.id),
      actorEmail: email,
      action: 'AUTH_LOGIN',
      resourceType: 'session',
      status: 'SUCCESS',
    });
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: mapUserRow(userRow),
    });
  })
);

app.post(
  '/api/auth/logout',
  requireAuth,
  asyncHandler((req, res) => {
    if (req.sessionTokenHash) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(
        new Date().toISOString(),
        req.sessionTokenHash
      );
    }
    logAudit({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'AUTH_LOGOUT',
      resourceType: 'session',
      status: 'SUCCESS',
    });
    res.json({ ok: true });
  })
);

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const experiments = (db.prepare('SELECT COUNT(*) AS cnt FROM experiments WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const notes = (db.prepare('SELECT COUNT(*) AS cnt FROM knowledge_notes WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const workflows = (db.prepare('SELECT COUNT(*) AS cnt FROM workflows WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  res.json({ user: req.user, counts: { experiments, notes, workflows } });
});

app.patch(
  '/api/auth/me',
  requireAuth,
  asyncHandler((req, res) => {
    const schema = z.object({
      displayName: z.string().trim().min(2).max(80),
      bio: z.string().trim().max(400).optional().default(''),
      organization: z.string().trim().max(120).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }
    db.prepare('UPDATE users SET display_name = ?, bio = ?, organization = ?, updated_at = ? WHERE id = ?').run(
      parsed.data.displayName,
      parsed.data.bio,
      parsed.data.organization,
      new Date().toISOString(),
      req.user!.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as Record<string, unknown>;
    logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'PROFILE_UPDATE', resourceType: 'user', resourceId: req.user!.id, status: 'SUCCESS' });
    res.json({ user: mapUserRow(updated) });
  })
);

app.post(
  '/api/auth/change-password',
  requireAuth,
  asyncHandler((req, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };
    if (!verifyPassword(parsed.data.currentPassword, row.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = hashPassword(parsed.data.newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(newHash, new Date().toISOString(), req.user!.id);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND token_hash != ?').run(
      new Date().toISOString(),
      req.user!.id,
      req.sessionTokenHash || ''
    );
    logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'PASSWORD_CHANGE', resourceType: 'user', resourceId: req.user!.id, status: 'SUCCESS' });
    res.json({ ok: true });
  })
);

app.post(
  '/api/auth/forgot-password',
  rateLimit(8, 60_000),
  asyncHandler((req, res) => {
    const schema = z.object({ email: z.string().trim().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('base64url');
      const tokenHash = sha256(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 15 * 60_000).toISOString();
      db.prepare(`
        INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
        VALUES (?, ?, ?, ?, NULL, ?)
      `).run(newId('rst'), user.id, tokenHash, expiresAt, now.toISOString());

      db.prepare(`
        INSERT INTO dev_outbox (id, to_email, subject, body, token_preview, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        newId('mail'),
        email,
        'NEXUS Password Reset Request (Local Dev Outbox)',
        `Single-use reset token (expires in 15 minutes): ${rawToken}`,
        rawToken,
        now.toISOString()
      );
      logAudit({ userId: user.id, actorEmail: email, action: 'PASSWORD_RESET_REQUEST', resourceType: 'user', resourceId: user.id, status: 'SUCCESS' });
    }
    res.json({
      ok: true,
      smtpConfigured: Boolean(process.env.SMTP_URL && process.env.SMTP_URL.trim()),
      message: process.env.SMTP_URL
        ? 'If that account exists, a password reset email has been queued.'
        : 'SMTP is not configured. In local development mode, check the Dev Outbox on the Reset Password tab to copy your single-use token.',
    });
  })
);

app.post(
  '/api/auth/reset-password',
  rateLimit(10, 60_000),
  asyncHandler((req, res) => {
    const schema = z.object({
      token: z.string().trim().min(10),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid reset token and password (8+ chars).' });
      return;
    }
    const tokenHash = sha256(parsed.data.token);
    const row = db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(tokenHash) as Record<string, unknown> | undefined;
    if (!row || row.used_at || new Date(String(row.expires_at)).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Reset token is invalid, already used, or expired.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(now, String(row.id));
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(parsed.data.newPassword),
      now,
      String(row.user_id)
    );
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ?').run(now, String(row.user_id));
    logAudit({ userId: String(row.user_id), actorEmail: 'password-reset', action: 'PASSWORD_RESET_COMPLETE', resourceType: 'user', resourceId: String(row.user_id), status: 'SUCCESS' });
    res.json({ ok: true, message: 'Password updated. You can now sign in with your new password.' });
  })
);

// Local Dev Outbox (strictly non-SMTP local testing aid)
app.get('/api/auth/dev-outbox', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required for Dev Outbox.' });
    return;
  }
  const rows = db.prepare('SELECT id, to_email, subject, body, created_at FROM dev_outbox ORDER BY created_at DESC LIMIT 20').all();
  res.json({ messages: rows });
});

// ============================================================
// CAPABILITY REGISTRY (ALL 395 RECORDS)
// ============================================================

app.get('/api/capabilities/summary', requireAuth, (_req, res) => {
  const byDivision = db
    .prepare('SELECT division, impl_status AS status, COUNT(*) AS count FROM capabilities GROUP BY division, impl_status')
    .all() as Array<{ division: string; status: string; count: number }>;
  const totals = db
    .prepare('SELECT division, COUNT(*) AS count FROM capabilities GROUP BY division')
    .all() as Array<{ division: string; count: number }>;
  const categories = db
    .prepare('SELECT division, category, COUNT(*) AS count FROM capabilities GROUP BY division, category ORDER BY division, category')
    .all();
  res.json({ byDivision, totals, categories });
});

app.get('/api/capabilities', requireAuth, (req, res) => {
  const division = typeof req.query.division === 'string' && req.query.division !== 'ALL' ? req.query.division : '';
  const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : '';
  const category = typeof req.query.category === 'string' && req.query.category !== 'ALL' ? req.query.category : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const limit = Math.min(500, Math.max(10, Number(req.query.limit ?? 150)));
  const offset = Math.max(0, Number(req.query.offset ?? 0));

  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (division) { clauses.push('division = ?'); params.push(division); }
  if (status) { clauses.push('impl_status = ?'); params.push(status); }
  if (category) { clauses.push('category = ?'); params.push(category); }
  if (search) {
    clauses.push('(id LIKE ? OR name LIKE ? OR description LIKE ? OR category LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS cnt FROM capabilities ${where}`).get(...params) as { cnt: number }).cnt;
  const rows = db
    .prepare(`SELECT * FROM capabilities ${where} ORDER BY id ASC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
  res.json({ total, items: rows });
});

app.get('/api/capabilities/:id', requireAuth, (req, res) => {
  const cap = db.prepare('SELECT * FROM capabilities WHERE id = ?').get(req.params.id);
  if (!cap) {
    res.status(404).json({ error: 'Capability not found.' });
    return;
  }
  const versions = db
    .prepare('SELECT * FROM capability_versions WHERE capability_id = ? ORDER BY created_at DESC')
    .all(req.params.id);
  const experiments = db
    .prepare('SELECT id, name, status, duration_ms, repro_hash, created_at FROM experiments WHERE capability_id = ? ORDER BY created_at DESC LIMIT 10')
    .all(req.params.id);
  res.json({ capability: cap, versions, experiments });
});

app.patch(
  '/api/capabilities/:id',
  requireAuth,
  asyncHandler((req, res) => {
    const existing = db.prepare('SELECT * FROM capabilities WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Capability not found.' });
      return;
    }
    const schema = z.object({
      impl_status: z.enum(['NOT_STARTED', 'PLANNED', 'IN_PROGRESS', 'PROTOTYPE', 'TESTING', 'WORKING', 'BLOCKED', 'UNSUPPORTED', 'HYPOTHETICAL']).optional(),
      research_status: z.string().trim().max(120).optional(),
      last_result: z.string().trim().max(1000).optional(),
      limitations: z.string().trim().max(1000).optional(),
      documentation: z.string().trim().max(2000).optional(),
      note: z.string().trim().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid capability update payload.' });
      return;
    }
    // Scientific rule: prevent marking ASI capabilities WORKING without explicit note
    if (existing.division === 'ASI' && parsed.data.impl_status === 'WORKING') {
      res.status(400).json({ error: 'Scientific honesty rule: ASI capabilities cannot be marked WORKING. Use PROTOTYPE for bounded safety controls or HYPOTHETICAL.' });
      return;
    }
    const now = new Date().toISOString();
    const nextStatus = parsed.data.impl_status || String(existing.impl_status);
    const nextVersionParts = String(existing.version || '1.0.0').split('.').map(Number);
    const nextVersion = `${nextVersionParts[0] || 1}.${(nextVersionParts[1] || 0) + 1}.0`;

    db.prepare(`
      UPDATE capabilities
      SET impl_status = ?, research_status = ?, last_result = ?, limitations = ?, documentation = ?, version = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextStatus,
      parsed.data.research_status ?? String(existing.research_status),
      parsed.data.last_result ?? String(existing.last_result),
      parsed.data.limitations ?? String(existing.limitations),
      parsed.data.documentation ?? String(existing.documentation),
      nextVersion,
      now,
      req.params.id
    );
    db.prepare(`
      INSERT INTO capability_versions (id, capability_id, version, status, note, author_email, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(newId('cv'), req.params.id, nextVersion, nextStatus, parsed.data.note || 'Updated via Capability Registry UI.', req.user!.email, now);

    logAudit({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'CAPABILITY_UPDATE',
      resourceType: 'capability',
      resourceId: req.params.id,
      status: 'SUCCESS',
      details: { previousStatus: existing.impl_status, nextStatus, version: nextVersion },
    });
    res.json({ capability: db.prepare('SELECT * FROM capabilities WHERE id = ?').get(req.params.id) });
  })
);

// ============================================================
// MODEL LABORATORY & PROVIDER MANAGER
// ============================================================

app.get('/api/models/providers', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM providers ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const enriched = rows.map((p) => {
    const reqEnv = String(p.requires_env || '');
    const envConfigured = !reqEnv || Boolean(process.env[reqEnv] && process.env[reqEnv] !== `MY_${reqEnv}`);
    return {
      ...p,
      envConfigured,
      secretStatus: reqEnv ? (envConfigured ? 'Set in server env' : `Unset (${reqEnv})`) : 'Not required',
    };
  });
  res.json({ providers: enriched });
});

app.post(
  '/api/models/providers',
  requireAuth,
  asyncHandler((req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      kind: z.enum(['ollama', 'openai_compatible']),
      endpointUrl: z.string().trim().url(),
      defaultModel: z.string().trim().min(1).max(120),
      notes: z.string().trim().max(300).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid provider input.' });
      return;
    }
    let cleanUrl: string;
    try {
      cleanUrl = validateProviderUrl(parsed.data.endpointUrl, parsed.data.kind);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Endpoint URL rejected.' });
      return;
    }
    const id = newId('prov');
    db.prepare(`
      INSERT INTO providers (id, name, kind, endpoint_url, default_model, enabled, requires_env, notes, last_status, last_checked_at)
      VALUES (?, ?, ?, ?, ?, 1, '', ?, 'UNKNOWN', NULL)
    `).run(id, parsed.data.name, parsed.data.kind, cleanUrl, parsed.data.defaultModel, parsed.data.notes);
    logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'PROVIDER_ADD', resourceType: 'provider', resourceId: id, status: 'SUCCESS' });
    res.status(201).json({ provider: db.prepare('SELECT * FROM providers WHERE id = ?').get(id) });
  })
);

app.post(
  '/api/models/providers/:id/test',
  requireAuth,
  asyncHandler(async (req, res) => {
    const prov = db.prepare('SELECT * FROM providers WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!prov) {
      res.status(404).json({ error: 'Provider not found.' });
      return;
    }
    const now = new Date().toISOString();
    let status = 'OFFLINE';
    let detail = '';

    try {
      if (prov.kind === 'local_sandbox') {
        status = 'ONLINE';
        detail = 'Deterministic Local Sandbox Engine responding in <1ms (zero API keys required).';
      } else if (prov.kind === 'gemini') {
        const client = getGeminiClient();
        if (!client) {
          status = 'MISSING_ENV';
          detail = 'GEMINI_API_KEY is not configured in server environment / Secrets panel.';
        } else {
          const ping = await runGeminiPrompt('Reply with strictly: NEXUS_OK');
          status = 'ONLINE';
          detail = `Live response received from ${ping.model}: "${ping.text.trim().slice(0, 60)}"`;
        }
      } else if (prov.kind === 'ollama') {
        const safeUrl = validateProviderUrl(String(prov.endpoint_url), 'ollama');
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 2500);
        try {
          const resp = await fetch(`${safeUrl}/api/tags`, { signal: ctrl.signal });
          if (resp.ok) {
            const data = (await resp.json()) as { models?: Array<{ name: string }> };
            status = 'ONLINE';
            detail = `Ollama reachable. Loaded models: ${(data.models || []).map((m) => m.name).join(', ') || 'none pulled yet'}.`;
          } else {
            status = 'ERROR';
            detail = `Ollama returned HTTP ${resp.status}.`;
          }
        } finally {
          clearTimeout(t);
        }
      } else if (prov.kind === 'huggingface') {
        status = process.env.HF_API_TOKEN?.trim() ? 'CONFIGURED' : 'MISSING_ENV';
        detail = process.env.HF_API_TOKEN?.trim()
          ? 'HF_API_TOKEN detected on server environment.'
          : 'HF_API_TOKEN is unset. Set in server .env to enable free-tier Hugging Face inference.';
      } else {
        status = 'CONFIGURED';
        detail = 'Custom HTTPS endpoint registered and SSRF-validated.';
      }
    } catch (err) {
      status = 'OFFLINE';
      detail = err instanceof Error ? err.message : 'Probe failed.';
    }

    db.prepare('UPDATE providers SET last_status = ?, last_checked_at = ? WHERE id = ?').run(status, now, String(prov.id));
    res.json({ id: prov.id, status, detail, checkedAt: now });
  })
);

app.delete('/api/models/providers/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  if (['sandbox-local', 'gemini-server', 'ollama-local', 'huggingface-api'].includes(req.params.id)) {
    res.status(400).json({ error: 'Built-in core adapters cannot be deleted.' });
    return;
  }
  db.prepare('DELETE FROM providers WHERE id = ?').run(req.params.id);
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'PROVIDER_DELETE', resourceType: 'provider', resourceId: req.params.id, status: 'SUCCESS' });
  res.json({ ok: true });
});

app.post(
  '/api/models/sandbox-infer',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      providerId: z.string().min(1),
      prompt: z.string().trim().min(2).max(4000),
      systemInstruction: z.string().trim().max(600).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a prompt (2–4000 chars).' });
      return;
    }
    const t0 = Date.now();
    if (parsed.data.providerId === 'gemini-server') {
      try {
        const result = await runGeminiPrompt(parsed.data.prompt, parsed.data.systemInstruction);
        res.json({ provider: 'gemini-server', model: result.model, latencyMs: Date.now() - t0, output: result.text });
      } catch (err) {
        res.status(503).json({ error: err instanceof Error ? err.message : 'Gemini API call failed.' });
      }
      return;
    }
    // Real deterministic local NLP analysis response
    const words = parsed.data.prompt.split(/\s+/).filter(Boolean);
    const sentences = parsed.data.prompt.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))).size;
    const lower = parsed.data.prompt.toLowerCase();
    const detectedDivision =
      lower.includes('asi') || lower.includes('superintelligence') || lower.includes('alignment')
        ? 'ASI'
        : lower.includes('agi') || lower.includes('general intelligence') || lower.includes('continual')
          ? 'AGI'
          : 'AI';
    const relatedCaps = db
      .prepare('SELECT id, name, impl_status FROM capabilities WHERE division = ? AND (name LIKE ? OR description LIKE ?) LIMIT 4')
      .all(detectedDivision, `%${words[0]?.replace(/[^a-zA-Z0-9]/g, '') || 'reasoning'}%`, `%${words[0]?.replace(/[^a-zA-Z0-9]/g, '') || 'reasoning'}%`);
    const summary = [
      `[Local Sandbox Analysis — No external LLM invoked]`,
      `Detected Division Focus: ${detectedDivision}`,
      `Token Count: ${words.length} words (${uniqueWords} unique, ${sentences.length} sentence(s))`,
      `Matched Registry Entries: ${(relatedCaps as Array<{ id: string; name: string; impl_status: string }>).map((c) => `${c.id} ${c.name} [${c.impl_status}]`).join(' · ') || 'None directly matched'}`,
      `Note: For open-ended generative answers, select "Gemini API (Server Proxy)" when GEMINI_API_KEY is configured or connect local Ollama.`,
    ].join('\n');
    res.json({ provider: 'sandbox-local', model: 'deterministic-v1', latencyMs: Date.now() - t0, output: summary });
  })
);

// ============================================================
// EXPERIMENT RUNNER & LIVE EXECUTION CONSOLE
// ============================================================

app.get('/api/experiments', requireAuth, (req, res) => {
  const division = typeof req.query.division === 'string' && req.query.division !== 'ALL' ? req.query.division : '';
  const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : '';
  const clauses: string[] = [];
  const params: string[] = [];
  if (division) { clauses.push('division = ?'); params.push(division); }
  if (status) { clauses.push('status = ?'); params.push(status); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM experiments ${where} ORDER BY created_at DESC LIMIT 100`).all(...params);
  res.json({ experiments: rows });
});

app.post(
  '/api/experiments',
  requireAuth,
  asyncHandler((req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      division: z.enum(['AI', 'AGI', 'ASI']),
      capabilityId: z.string().trim().nullable().optional(),
      providerId: z.string().trim().default('sandbox-local'),
      modelName: z.string().trim().default('deterministic-v1'),
      objective: z.string().trim().min(4).max(1000),
      parameters: z
        .object({
          method: z.enum(['statistical_anomaly', 'q_learning_grid', 'safety_policy_audit']).optional(),
          seed: z.number().int().min(0).max(999999).optional(),
          iterations: z.number().int().min(5).max(200).optional(),
          dataset: z.array(z.number()).max(120).optional(),
          prompt: z.string().max(2000).optional(),
        })
        .optional()
        .default({}),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid experiment configuration.' });
      return;
    }

    const id = newId('exp');
    const now = new Date().toISOString();
    const reproHash = crypto.createHash('sha256').update(`${id}:${now}`).digest('hex').slice(0, 16);

    db.prepare(`
      INSERT INTO experiments (
        id, user_id, name, division, capability_id, provider_id, model_name, objective,
        parameters_json, status, stage, progress, repro_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'QUEUED', 'QUEUED', 0, ?, ?)
    `).run(
      id,
      req.user!.id,
      parsed.data.name,
      parsed.data.division,
      parsed.data.capabilityId || null,
      parsed.data.providerId,
      parsed.data.modelName,
      parsed.data.objective,
      JSON.stringify(parsed.data.parameters),
      reproHash,
      now
    );

    logAudit({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'EXPERIMENT_START',
      resourceType: 'experiment',
      resourceId: id,
      status: 'SUCCESS',
      details: { division: parsed.data.division, providerId: parsed.data.providerId },
    });

    startExperimentRun({
      id,
      userId: req.user!.id,
      actorEmail: req.user!.email,
      name: parsed.data.name,
      division: parsed.data.division,
      capabilityId: parsed.data.capabilityId || null,
      providerId: parsed.data.providerId,
      modelName: parsed.data.modelName,
      objective: parsed.data.objective,
      parameters: parsed.data.parameters,
    });

    res.status(201).json({ experiment: db.prepare('SELECT * FROM experiments WHERE id = ?').get(id) });
  })
);

app.post('/api/experiments/emergency-stop', requireAuth, (req: AuthedRequest, res: Response) => {
  const result = emergencyStopAll(req.user!.id, req.user!.email);
  res.json({ ok: true, ...result });
});

app.get('/api/experiments/:id', requireAuth, (req, res) => {
  const exp = db.prepare('SELECT * FROM experiments WHERE id = ?').get(req.params.id);
  if (!exp) {
    res.status(404).json({ error: 'Experiment not found.' });
    return;
  }
  const logs = db
    .prepare('SELECT * FROM experiment_logs WHERE experiment_id = ? ORDER BY id ASC')
    .all(req.params.id);
  res.json({ experiment: exp, logs });
});

app.get('/api/experiments/:id/stream', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let lastId = 0;
  const sendUpdate = () => {
    const exp = db.prepare('SELECT id, status, stage, progress, duration_ms, error_message FROM experiments WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!exp) {
      res.write(`event: end\ndata: ${JSON.stringify({ reason: 'NOT_FOUND' })}\n\n`);
      clearInterval(interval);
      res.end();
      return;
    }
    const newLogs = db
      .prepare('SELECT * FROM experiment_logs WHERE experiment_id = ? AND id > ? ORDER BY id ASC')
      .all(req.params.id, lastId) as Array<{ id: number }>;
    for (const log of newLogs) {
      lastId = Math.max(lastId, log.id);
      res.write(`event: log\ndata: ${JSON.stringify(log)}\n\n`);
    }
    res.write(`event: status\ndata: ${JSON.stringify(exp)}\n\n`);
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(String(exp.status))) {
      res.write(`event: end\ndata: ${JSON.stringify({ status: exp.status })}\n\n`);
      clearInterval(interval);
      res.end();
    }
  };

  sendUpdate();
  const interval = setInterval(sendUpdate, 300);
  req.on('close', () => clearInterval(interval));
});

app.post('/api/experiments/:id/cancel', requireAuth, (req: AuthedRequest, res: Response) => {
  const cancelled = cancelExperiment(req.params.id);
  if (!cancelled) {
    res.status(409).json({ error: 'Experiment is not currently running.' });
    return;
  }
  res.json({ ok: true, id: req.params.id });
});

app.delete('/api/experiments/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  cancelExperiment(req.params.id);
  db.prepare('DELETE FROM experiments WHERE id = ?').run(req.params.id);
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'EXPERIMENT_DELETE', resourceType: 'experiment', resourceId: req.params.id, status: 'SUCCESS' });
  res.json({ ok: true });
});

// ============================================================
// BENCHMARK CENTER
// ============================================================

app.get('/api/benchmarks/suites', requireAuth, (_req, res) => {
  res.json({ suites: BENCHMARK_SUITES });
});

app.get('/api/benchmarks/runs', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM benchmark_runs ORDER BY created_at DESC LIMIT 100').all();
  res.json({ runs: rows });
});

app.post(
  '/api/benchmarks/run',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      suiteId: z.string().min(1),
      providerId: z.string().default('sandbox-local'),
      modelName: z.string().default('deterministic-v1'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid benchmark request.' });
      return;
    }
    const result = await runBenchmarkSuite({
      suiteId: parsed.data.suiteId,
      providerId: parsed.data.providerId,
      modelName: parsed.data.modelName,
      userId: req.user!.id,
      actorEmail: req.user!.email,
    });
    res.status(201).json({ run: result });
  })
);

// ============================================================
// KNOWLEDGE CENTER (NOTES, VERSIONS, UPLOADS, GRAPH)
// ============================================================

app.get('/api/knowledge/notes', requireAuth, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const rows = search
    ? db
        .prepare('SELECT * FROM knowledge_notes WHERE title LIKE ? OR content LIKE ? OR tags_json LIKE ? ORDER BY updated_at DESC')
        .all(`%${search}%`, `%${search}%`, `%${search}%`)
    : db.prepare('SELECT * FROM knowledge_notes ORDER BY updated_at DESC').all();
  const uploads = db.prepare('SELECT id, note_id, filename, mime_type, size_bytes, sha256, created_at FROM knowledge_uploads ORDER BY created_at DESC').all();
  res.json({ notes: rows, uploads });
});

app.post('/api/knowledge/notes', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(160),
    category: z.string().trim().min(2).max(60).default('Research'),
    tags: z.array(z.string().trim().max(30)).max(10).optional().default([]),
    content: z.string().trim().min(2).max(12000),
    sourceRef: z.string().trim().max(240).optional().default(''),
    experimentId: z.string().trim().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid note payload.' });
    return;
  }
  const id = newId('note');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO knowledge_notes (id, user_id, title, category, tags_json, content, source_ref, experiment_id, version, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    req.user!.id,
    parsed.data.title,
    parsed.data.category,
    JSON.stringify(parsed.data.tags),
    parsed.data.content,
    parsed.data.sourceRef,
    parsed.data.experimentId || null,
    now,
    now
  );
  db.prepare('INSERT INTO knowledge_versions (id, note_id, version, content, created_at) VALUES (?, ?, 1, ?, ?)').run(newId('nv'), id, parsed.data.content, now);
  if (parsed.data.experimentId) {
    db.prepare('INSERT INTO knowledge_edges (id, source_id, source_type, target_id, target_type, relation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      newId('edge'), id, 'note', parsed.data.experimentId, 'experiment', 'documents', now
    );
  }
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'KNOWLEDGE_CREATE', resourceType: 'note', resourceId: id, status: 'SUCCESS' });
  res.status(201).json({ note: db.prepare('SELECT * FROM knowledge_notes WHERE id = ?').get(id) });
});

app.patch('/api/knowledge/notes/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const existing = db.prepare('SELECT * FROM knowledge_notes WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  const schema = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    content: z.string().trim().min(2).max(12000),
    category: z.string().trim().max(60).optional(),
    sourceRef: z.string().trim().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid note update.' });
    return;
  }
  const nextVer = Number(existing.version || 1) + 1;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE knowledge_notes SET title = ?, category = ?, content = ?, source_ref = ?, version = ?, updated_at = ?
    WHERE id = ?
  `).run(
    parsed.data.title ?? String(existing.title),
    parsed.data.category ?? String(existing.category),
    parsed.data.content,
    parsed.data.sourceRef ?? String(existing.source_ref),
    nextVer,
    now,
    req.params.id
  );
  db.prepare('INSERT INTO knowledge_versions (id, note_id, version, content, created_at) VALUES (?, ?, ?, ?, ?)').run(newId('nv'), req.params.id, nextVer, parsed.data.content, now);
  res.json({ note: db.prepare('SELECT * FROM knowledge_notes WHERE id = ?').get(req.params.id) });
});

app.get('/api/knowledge/notes/:id/versions', requireAuth, (req, res) => {
  const versions = db.prepare('SELECT * FROM knowledge_versions WHERE note_id = ? ORDER BY version DESC').all(req.params.id);
  res.json({ versions });
});

app.delete('/api/knowledge/notes/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM knowledge_notes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/knowledge/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    filename: z.string().trim().min(1).max(120),
    mimeType: z.string().trim().max(80),
    contentText: z.string().max(512_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid upload payload (max 512 KB text).' });
    return;
  }
  const ext = path.extname(parsed.data.filename).toLowerCase();
  if (!['.txt', '.md', '.json', '.csv'].includes(ext)) {
    res.status(400).json({ error: 'For safety, only .txt, .md, .json, and .csv uploads are permitted.' });
    return;
  }
  const safeName = path.basename(parsed.data.filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const hash = sha256(parsed.data.contentText);
  const id = newId('upl');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO knowledge_uploads (id, user_id, note_id, filename, mime_type, size_bytes, content_text, sha256, created_at)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, safeName, parsed.data.mimeType || 'text/plain', Buffer.byteLength(parsed.data.contentText, 'utf8'), parsed.data.contentText, hash, now);
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'KNOWLEDGE_UPLOAD', resourceType: 'upload', resourceId: id, status: 'SUCCESS', details: { safeName, sha256: hash } });
  res.status(201).json({ upload: { id, filename: safeName, sha256: hash, sizeBytes: Buffer.byteLength(parsed.data.contentText, 'utf8'), createdAt: now } });
});

app.get('/api/knowledge/graph', requireAuth, (_req, res) => {
  const notes = db.prepare('SELECT id, title, category, experiment_id FROM knowledge_notes LIMIT 30').all() as Array<Record<string, unknown>>;
  const exps = db.prepare('SELECT id, name, division, capability_id FROM experiments LIMIT 20').all() as Array<Record<string, unknown>>;
  const nodes: Array<{ id: string; label: string; type: string }> = [
    { id: 'DIV-AI', label: 'AI Division (125)', type: 'division' },
    { id: 'DIV-AGI', label: 'AGI Research (145)', type: 'division' },
    { id: 'DIV-ASI', label: 'ASI Safety (125)', type: 'division' },
  ];
  const edges: Array<{ from: string; to: string; relation: string }> = [];
  for (const e of exps) {
    nodes.push({ id: String(e.id), label: String(e.name), type: 'experiment' });
    edges.push({ from: `DIV-${String(e.division)}`, to: String(e.id), relation: 'contains' });
  }
  for (const n of notes) {
    nodes.push({ id: String(n.id), label: String(n.title), type: 'note' });
    if (n.experiment_id) edges.push({ from: String(n.id), to: String(n.experiment_id), relation: 'documents' });
    else edges.push({ from: 'DIV-AI', to: String(n.id), relation: 'references' });
  }
  res.json({ nodes, edges });
});

// ============================================================
// AUTOMATION WORKFLOWS
// ============================================================

app.get('/api/workflows', requireAuth, (_req, res) => {
  const workflows = db.prepare('SELECT * FROM workflows ORDER BY updated_at DESC').all();
  const runs = db.prepare('SELECT * FROM workflow_runs ORDER BY started_at DESC LIMIT 40').all();
  res.json({ workflows, runs });
});

app.post('/api/workflows', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).optional().default(''),
    division: z.enum(['AI', 'AGI', 'ASI']).default('AI'),
    triggerType: z.enum(['manual', 'schedule']).default('manual'),
    scheduleCron: z.string().trim().max(60).optional().default(''),
    retryLimit: z.number().int().min(0).max(5).default(1),
    nodes: z.array(z.any()).min(1).max(20),
    edges: z.array(z.any()).max(40).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid workflow configuration.' });
    return;
  }
  const id = newId('wf');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO workflows (id, user_id, name, description, division, trigger_type, schedule_cron, nodes_json, edges_json, retry_limit, enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id, req.user!.id, parsed.data.name, parsed.data.description, parsed.data.division,
    parsed.data.triggerType, parsed.data.scheduleCron, JSON.stringify(parsed.data.nodes),
    JSON.stringify(parsed.data.edges), parsed.data.retryLimit, now, now
  );
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'WORKFLOW_CREATE', resourceType: 'workflow', resourceId: id, status: 'SUCCESS' });
  res.status(201).json({ workflow: db.prepare('SELECT * FROM workflows WHERE id = ?').get(id) });
});

app.delete('/api/workflows/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM workflows WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/workflows/:id/run', requireAuth, (req: AuthedRequest, res: Response) => {
  const wf = db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id);
  if (!wf) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const runId = newId('wfr');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO workflow_runs (id, workflow_id, user_id, status, current_node_id, awaiting_approval_node_id, step_results_json, logs_json, error_message, started_at, finished_at)
    VALUES (?, ?, ?, 'RUNNING', '', '', '[]', '[]', '', ?, NULL)
  `).run(runId, req.params.id, req.user!.id, now);
  executeWorkflowRun({ runId, workflowId: req.params.id, userId: req.user!.id, actorEmail: req.user!.email });
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'WORKFLOW_START', resourceType: 'workflow', resourceId: req.params.id, status: 'SUCCESS', details: { runId } });
  res.status(201).json({ run: db.prepare('SELECT * FROM workflow_runs WHERE id = ?').get(runId) });
});

app.post('/api/workflows/runs/:runId/approve', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({ approved: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Approval boolean required.' });
    return;
  }
  const run = db.prepare('SELECT * FROM workflow_runs WHERE id = ?').get(req.params.runId) as Record<string, unknown> | undefined;
  if (!run || run.status !== 'AWAITING_APPROVAL') {
    res.status(409).json({ error: 'Workflow run is not awaiting approval.' });
    return;
  }
  executeWorkflowRun({
    runId: String(run.id),
    workflowId: String(run.workflow_id),
    userId: req.user!.id,
    actorEmail: req.user!.email,
    resumeAfterNodeId: String(run.awaiting_approval_node_id),
    approved: parsed.data.approved,
  });
  logAudit({
    userId: req.user!.id,
    actorEmail: req.user!.email,
    action: parsed.data.approved ? 'WORKFLOW_APPROVED' : 'WORKFLOW_REJECTED',
    resourceType: 'workflow_run',
    resourceId: String(run.id),
    status: 'SUCCESS',
  });
  res.json({ run: db.prepare('SELECT * FROM workflow_runs WHERE id = ?').get(String(run.id)) });
});

app.post('/api/workflows/runs/:runId/cancel', requireAuth, (req: AuthedRequest, res: Response) => {
  cancelWorkflowRun(req.params.runId);
  res.json({ ok: true });
});

// ============================================================
// AUDIT LOGS & EXPORTS
// ============================================================

app.get('/api/audit', requireAuth, (req, res) => {
  const limit = Math.min(200, Math.max(10, Number(req.query.limit ?? 80)));
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?').all(limit);
  res.json({ logs: rows });
});

app.get('/api/exports/capabilities.csv', requireAuth, (req: AuthedRequest, res: Response) => {
  const rows = db.prepare('SELECT id, division, category, name, impl_status, research_status, safety_class, version, last_result FROM capabilities ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['ID', 'Division', 'Category', 'Name', 'Status', 'Research Status', 'Safety Class', 'Version', 'Last Result'].join(','),
    ...rows.map((r) => [r.id, r.division, r.category, r.name, r.impl_status, r.research_status, r.safety_class, r.version, r.last_result].map(esc).join(',')),
  ];
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'EXPORT_CSV', resourceType: 'capabilities', status: 'SUCCESS' });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="nexus-capabilities.csv"');
  res.send(lines.join('\n'));
});

app.get('/api/exports/full-report', requireAuth, (req: AuthedRequest, res: Response) => {
  const capabilities = db.prepare('SELECT id, division, category, name, impl_status, safety_class, version FROM capabilities ORDER BY id ASC').all();
  const experiments = db.prepare('SELECT id, name, division, provider_id, status, duration_ms, metrics_json, repro_hash, created_at FROM experiments ORDER BY created_at DESC LIMIT 50').all();
  const benchmarks = db.prepare('SELECT id, suite_name, division, status, score, max_score, dataset_version, created_at FROM benchmark_runs ORDER BY created_at DESC LIMIT 50').all();
  const notes = db.prepare('SELECT id, title, category, source_ref, version, updated_at FROM knowledge_notes ORDER BY updated_at DESC LIMIT 50').all();
  logAudit({ userId: req.user!.id, actorEmail: req.user!.email, action: 'EXPORT_REPORT', resourceType: 'platform', status: 'SUCCESS' });
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="nexus-full-report.json"');
  res.send(JSON.stringify({ exportedAt: new Date().toISOString(), capabilitiesCount: capabilities.length, capabilities, experiments, benchmarks, notes }, null, 2));
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[NEXUS API ERROR]', err);
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NEXUS server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
