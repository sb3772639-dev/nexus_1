import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { buildAllCapabilities } from './capabilities_data.ts';

const dbPath = path.resolve(process.cwd(), process.env.NEXUS_DB_PATH || './data/nexus.db');
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new DatabaseSync(dbPath);
export const DB_FILE_PATH = dbPath;

export function getDbPath(): string {
  return dbPath;
}

export function initDatabase(): void {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
      (r) => r.version
    )
  );

  const migrations: Array<{ version: number; name: string; sql: string }> = [
    {
      version: 1,
      name: 'initial_core_schema',
      sql: `
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'researcher',
          bio TEXT NOT NULL DEFAULT '',
          organization TEXT NOT NULL DEFAULT '',
          password_hash TEXT NOT NULL,
          email_verified INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          revoked_at TEXT,
          user_agent TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS password_resets (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS dev_outbox (
          id TEXT PRIMARY KEY,
          to_email TEXT NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          token_preview TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS capabilities (
          id TEXT PRIMARY KEY,
          division TEXT NOT NULL,
          category TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          requirements TEXT NOT NULL,
          dependencies TEXT NOT NULL,
          impl_status TEXT NOT NULL,
          research_status TEXT NOT NULL,
          safety_class TEXT NOT NULL,
          test_procedure TEXT NOT NULL,
          eval_method TEXT NOT NULL,
          last_result TEXT NOT NULL,
          limitations TEXT NOT NULL,
          documentation TEXT NOT NULL,
          version TEXT NOT NULL DEFAULT '1.0.0',
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS capability_versions (
          id TEXT PRIMARY KEY,
          capability_id TEXT NOT NULL,
          version TEXT NOT NULL,
          status TEXT NOT NULL,
          note TEXT NOT NULL,
          author_email TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (capability_id) REFERENCES capabilities(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS providers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          kind TEXT NOT NULL,
          endpoint_url TEXT NOT NULL DEFAULT '',
          default_model TEXT NOT NULL,
          enabled INTEGER NOT NULL DEFAULT 1,
          requires_env TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          last_status TEXT NOT NULL DEFAULT 'UNKNOWN',
          last_checked_at TEXT
        );

        CREATE TABLE IF NOT EXISTS experiments (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          division TEXT NOT NULL,
          capability_id TEXT,
          provider_id TEXT NOT NULL,
          model_name TEXT NOT NULL,
          objective TEXT NOT NULL,
          parameters_json TEXT NOT NULL,
          status TEXT NOT NULL,
          stage TEXT NOT NULL,
          progress INTEGER NOT NULL DEFAULT 0,
          started_at TEXT,
          finished_at TEXT,
          duration_ms INTEGER NOT NULL DEFAULT 0,
          output_json TEXT NOT NULL DEFAULT '{}',
          metrics_json TEXT NOT NULL DEFAULT '{}',
          error_message TEXT NOT NULL DEFAULT '',
          repro_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS experiment_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          experiment_id TEXT NOT NULL,
          level TEXT NOT NULL,
          stage TEXT NOT NULL,
          message TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (experiment_id) REFERENCES experiments(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS benchmark_runs (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          suite_id TEXT NOT NULL,
          suite_name TEXT NOT NULL,
          division TEXT NOT NULL,
          dataset_version TEXT NOT NULL,
          provider_id TEXT NOT NULL,
          model_name TEXT NOT NULL,
          status TEXT NOT NULL,
          score REAL NOT NULL,
          max_score REAL NOT NULL,
          metrics_json TEXT NOT NULL,
          failures_json TEXT NOT NULL,
          limitations TEXT NOT NULL,
          conditions_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS knowledge_notes (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          tags_json TEXT NOT NULL,
          content TEXT NOT NULL,
          source_ref TEXT NOT NULL DEFAULT '',
          experiment_id TEXT,
          version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS knowledge_versions (
          id TEXT PRIMARY KEY,
          note_id TEXT NOT NULL,
          version INTEGER NOT NULL,
          content TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (note_id) REFERENCES knowledge_notes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS knowledge_uploads (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          note_id TEXT,
          filename TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          content_text TEXT NOT NULL,
          sha256 TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS knowledge_edges (
          id TEXT PRIMARY KEY,
          source_id TEXT NOT NULL,
          source_type TEXT NOT NULL,
          target_id TEXT NOT NULL,
          target_type TEXT NOT NULL,
          relation TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workflows (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          division TEXT NOT NULL,
          trigger_type TEXT NOT NULL,
          schedule_cron TEXT NOT NULL DEFAULT '',
          nodes_json TEXT NOT NULL,
          edges_json TEXT NOT NULL,
          retry_limit INTEGER NOT NULL DEFAULT 1,
          enabled INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS workflow_runs (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          status TEXT NOT NULL,
          current_node_id TEXT NOT NULL DEFAULT '',
          awaiting_approval_node_id TEXT NOT NULL DEFAULT '',
          step_results_json TEXT NOT NULL,
          logs_json TEXT NOT NULL,
          error_message TEXT NOT NULL DEFAULT '',
          started_at TEXT NOT NULL,
          finished_at TEXT,
          FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT,
          actor_email TEXT NOT NULL,
          action TEXT NOT NULL,
          resource_type TEXT NOT NULL,
          resource_id TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL,
          details_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_caps_division ON capabilities(division);
        CREATE INDEX IF NOT EXISTS idx_caps_status ON capabilities(impl_status);
        CREATE INDEX IF NOT EXISTS idx_exp_user ON experiments(user_id);
        CREATE INDEX IF NOT EXISTS idx_exp_logs_exp ON experiment_logs(experiment_id);
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
      `,
    },
  ];

  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
  );
  for (const m of migrations) {
    if (!applied.has(m.version)) {
      db.exec(m.sql);
      insertMigration.run(m.version, m.name, new Date().toISOString());
    }
  }

  seedCapabilities();
  seedProviders();
}

function seedCapabilities(): void {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM capabilities').get() as { cnt: number };
  if (countRow.cnt >= 395) return;

  const now = new Date().toISOString();
  const records = buildAllCapabilities();
  const insertCap = db.prepare(`
    INSERT OR IGNORE INTO capabilities (
      id, division, category, name, description, requirements, dependencies,
      impl_status, research_status, safety_class, test_procedure, eval_method,
      last_result, limitations, documentation, version, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVer = db.prepare(`
    INSERT OR IGNORE INTO capability_versions (
      id, capability_id, version, status, note, author_email, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN TRANSACTION');
  try {
    for (const c of records) {
      insertCap.run(
        c.id,
        c.division,
        c.category,
        c.name,
        c.description,
        c.requirements,
        c.dependencies,
        c.implStatus,
        c.researchStatus,
        c.safetyClass,
        c.testProcedure,
        c.evalMethod,
        c.lastResult,
        c.limitations,
        c.documentation,
        c.version,
        now
      );
      insertVer.run(
        crypto.randomUUID(),
        c.id,
        c.version,
        c.implStatus,
        'Initial baseline record seeded from NEXUS Master Specification.',
        'system@nexus.local',
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedProviders(): void {
  const insertProvider = db.prepare(`
    INSERT OR IGNORE INTO providers (
      id, name, kind, endpoint_url, default_model, enabled, requires_env, notes, last_status, last_checked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProvider.run(
    'sandbox-local',
    'NEXUS Local Sandbox Engine',
    'local_sandbox',
    'internal://sandbox',
    'deterministic-v1',
    1,
    '',
    'Zero-budget built-in engine for statistical analysis, logic checks, Q-learning, anomaly detection, clustering, RAG scoring, and safety simulations. Runs completely offline with zero API keys.',
    'ONLINE',
    new Date().toISOString()
  );

  insertProvider.run(
    'gemini-server',
    'Gemini API (Server Proxy)',
    'gemini',
    'https://generativelanguage.googleapis.com',
    'gemini-helium',
    1,
    'GEMINI_API_KEY',
    'Optional cloud LLM adapter configured strictly via server environment variable GEMINI_API_KEY. Never exposed to the browser.',
    process.env.GEMINI_API_KEY ? 'CONFIGURED' : 'MISSING_ENV',
    null
  );

  insertProvider.run(
    'ollama-local',
    'Ollama Local Runtime',
    'ollama',
    process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    'llama3.2:1b',
    1,
    '',
    'Optional zero-budget local model server for Windows 11. Recommended 1B–1.5B quantized models for 8 GB RAM laptops.',
    'UNKNOWN',
    null
  );

  insertProvider.run(
    'huggingface-api',
    'Hugging Face Inference',
    'huggingface',
    'https://api-inference.huggingface.co',
    'meta-llama/Llama-3.2-1B-Instruct',
    1,
    'HF_API_TOKEN',
    'Optional free-tier Hugging Face Inference adapter configured strictly via server environment variable HF_API_TOKEN.',
    process.env.HF_API_TOKEN ? 'CONFIGURED' : 'MISSING_ENV',
    null
  );
}

export function newId(prefix = ''): string {
  const id = crypto.randomUUID();
  return prefix ? `${prefix}_${id.slice(0, 12)}` : id;
}
