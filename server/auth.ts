import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'admin' | 'researcher';
  bio: string;
  organization: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function createSession(userId: string, userAgent = ''): { token: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7).toISOString();
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, revoked_at, user_agent)
    VALUES (?, ?, ?, ?, ?, NULL, ?)
  `).run(crypto.randomUUID(), userId, tokenHash, now.toISOString(), expiresAt, userAgent.slice(0, 200));
  return { token: rawToken, expiresAt };
}

export function logAudit(params: {
  userId?: string | null;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  status: 'SUCCESS' | 'DENIED' | 'ERROR';
  details?: Record<string, unknown>;
}): void {
  try {
    db.prepare(`
      INSERT INTO audit_logs (user_id, actor_email, action, resource_type, resource_id, status, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      params.userId ?? null,
      params.actorEmail,
      params.action,
      params.resourceType,
      params.resourceId ?? '',
      params.status,
      JSON.stringify(params.details ?? {}),
      new Date().toISOString()
    );
  } catch {
    // Audit logging must not crash active request handling
  }
}

export function mapUserRow(row: Record<string, unknown>): AuthUser {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    role: row.role === 'admin' ? 'admin' : 'researcher',
    bio: String(row.bio ?? ''),
    organization: String(row.organization ?? ''),
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at),
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryToken = typeof req.query.token === 'string' && req.path.endsWith('/stream') ? req.query.token : '';
  const token = bearer || queryToken;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const tokenHash = sha256(token);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.bio, u.organization, u.email_verified, u.created_at,
              s.expires_at, s.revoked_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  if (row.revoked_at || new Date(String(row.expires_at)).getTime() <= Date.now()) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  req.user = mapUserRow(row);
  req.sessionTokenHash = tokenHash;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required for this action.' });
    return;
  }
  next();
}

// Simple in-memory sliding-window rate limiter suitable for single-process local platform
const rateBuckets = new Map<string, number[]>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({
        error: `Too many requests. Please wait ${Math.ceil(windowMs / 1000)} seconds before retrying.`,
      });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}
