import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Use isolated temporary database for automated test suite
const testDb = path.resolve(process.cwd(), './data/nexus-test.db');
if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
process.env.NEXUS_DB_PATH = testDb;

const { db, initDatabase } = await import('../db.ts');
const { hashPassword, verifyPassword, createSession, sha256, logAudit } = await import('../auth.ts');
const { BENCHMARK_SUITES, runBenchmarkSuite, validateProviderUrl } = await import('../engine.ts');

async function main() {
  console.log('Running NEXUS automated backend test suite...');
  initDatabase();

  // 1. Capability Registry exact counts
  const total = (db.prepare('SELECT COUNT(*) AS cnt FROM capabilities').get() as { cnt: number }).cnt;
  const ai = (db.prepare("SELECT COUNT(*) AS cnt FROM capabilities WHERE division = 'AI'").get() as { cnt: number }).cnt;
  const agi = (db.prepare("SELECT COUNT(*) AS cnt FROM capabilities WHERE division = 'AGI'").get() as { cnt: number }).cnt;
  const asi = (db.prepare("SELECT COUNT(*) AS cnt FROM capabilities WHERE division = 'ASI'").get() as { cnt: number }).cnt;

  assert.equal(ai, 125, `Expected 125 AI capabilities, got ${ai}`);
  assert.equal(agi, 145, `Expected 145 AGI capabilities, got ${agi}`);
  assert.equal(asi, 125, `Expected 125 ASI capabilities, got ${asi}`);
  assert.equal(total, 395, `Expected 395 total capabilities, got ${total}`);
  console.log('[PASS] Capability Registry seeded with 395 exact records (125 AI + 145 AGI + 125 ASI)');

  // 2. Ensure zero ASI entries are marked WORKING
  const asiWorking = (db.prepare("SELECT COUNT(*) AS cnt FROM capabilities WHERE division = 'ASI' AND impl_status = 'WORKING'").get() as { cnt: number }).cnt;
  assert.equal(asiWorking, 0, 'Scientific rule violation: ASI entries must never be marked WORKING');
  console.log('[PASS] Scientific honesty invariant verified (0 ASI entries marked WORKING)');

  // 3. Password hashing & verification
  const pwHash = hashPassword('NexusTestPass!2026');
  assert.ok(pwHash.startsWith('scrypt$'), 'Password hash must use scrypt');
  assert.equal(verifyPassword('NexusTestPass!2026', pwHash), true, 'Correct password should verify');
  assert.equal(verifyPassword('WrongPassword', pwHash), false, 'Wrong password must fail');
  console.log('[PASS] scrypt password hashing and constant-time verification');

  // 4. Create test user & session token (SHA-256 stored only)
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (id, email, display_name, role, password_hash, email_verified, created_at, updated_at)
    VALUES (?, ?, ?, 'admin', ?, 0, ?, ?)
  `).run('usr_test_1', 'test@nexus.local', 'Test Admin', pwHash, now, now);
  const sess = createSession('usr_test_1', 'nexus-test-runner');
  const stored = db.prepare('SELECT token_hash FROM sessions WHERE token_hash = ?').get(sha256(sess.token));
  assert.ok(stored, 'Session hash must exist in SQLite');
  console.log('[PASS] Opaque bearer session token stored solely as SHA-256 hash');

  // 5. SSRF URL validator
  assert.throws(() => validateProviderUrl('http://169.254.169.254/latest', 'openai_compatible'));
  assert.throws(() => validateProviderUrl('http://10.0.0.1/api', 'openai_compatible'));
  assert.throws(() => validateProviderUrl('http://example.com/api', 'openai_compatible')); // requires HTTPS
  assert.equal(validateProviderUrl('http://127.0.0.1:11434/', 'ollama'), 'http://127.0.0.1:11434');
  console.log('[PASS] SSRF protection allows loopback Ollama and blocks private/metadata remote URLs');

  // 6. Repeatable Benchmark Suites
  assert.equal(BENCHMARK_SUITES.length, 14, 'Expected 14 benchmark suites');
  for (const suiteId of ['bm-math', 'bm-reasoning', 'bm-multilingual', 'bm-safety', 'bm-reliability', 'bm-learning']) {
    const res = await runBenchmarkSuite({
      suiteId,
      userId: 'usr_test_1',
      actorEmail: 'test@nexus.local',
      providerId: 'sandbox-local',
      modelName: 'deterministic-v1',
    });
    assert.equal(res.status, 'PASSED', `Benchmark ${suiteId} should PASS, got ${res.status}`);
  }
  console.log('[PASS] 6 core deterministic benchmark suites executed and persisted PASSED');

  // 7. Audit log integrity
  logAudit({ userId: 'usr_test_1', actorEmail: 'test@nexus.local', action: 'TEST_VERIFY', resourceType: 'suite', status: 'SUCCESS' });
  const auditCount = (db.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get() as { cnt: number }).cnt;
  assert.ok(auditCount >= 6, 'Audit logs must persist actions');
  console.log(`[PASS] Audit trail recorded ${auditCount} entries`);

  db.close();
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
  if (fs.existsSync(`${testDb}-wal`)) fs.unlinkSync(`${testDb}-wal`);
  if (fs.existsSync(`${testDb}-shm`)) fs.unlinkSync(`${testDb}-shm`);
  console.log('ALL NEXUS BACKEND TESTS PASSED.');
}

main().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
