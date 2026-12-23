import crypto from 'crypto';
import type {NextFunction, Request, Response} from 'express';
import {db} from './db.ts';

export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: string;
  linkedEntityId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Signing key held strictly in server memory (never hardcoded, env override optional)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export function hashPassword(password: string): {hash: string; salt: string} {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return {hash, salt};
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export function signToken(userId: string, role: UserRole): {token: string; expiresAt: number} {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({sub: userId, role, exp: expiresAt})).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return {token: `${payload}.${sig}`, expiresAt};
}

export function verifyToken(token: string): {sub: string; role: UserRole; exp: number} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthUserFromRequest(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const rawToken = header.slice(7).trim();
  const decoded = verifyToken(rawToken);
  if (!decoded) return null;

  // Always verify current role and active status directly against the centralized DB
  const row = db
    .prepare(
      'SELECT id, username, email, full_name, role, status, linked_entity_id FROM users WHERE id = ?'
    )
    .get(decoded.sub) as
    | {
        id: string;
        username: string;
        email: string | null;
        full_name: string;
        role: UserRole;
        status: string;
        linked_entity_id: string | null;
      }
    | undefined;

  if (!row || row.status !== 'active') return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email || '',
    fullName: row.full_name,
    role: row.role,
    status: row.status,
    linkedEntityId: row.linked_entity_id,
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthUserFromRequest(req);
  if (!user) {
    res.status(401).json({error: 'Authentication required or session expired.'});
    return;
  }
  req.user = user;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({error: 'Authentication required.'});
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({error: 'Access denied for your account role.'});
      return;
    }
    next();
  };
}

export function requireModule(moduleKey: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Admin can still access modules in Master Control / management, or we enforce for non-admin
    const mod = db
      .prepare('SELECT is_enabled, name FROM module_settings WHERE module_key = ?')
      .get(moduleKey) as {is_enabled: number; name: string} | undefined;
    if (mod && mod.is_enabled === 0 && req.user?.role !== 'admin') {
      res.status(403).json({
        error: `The ${mod.name} module is currently disabled by the Administrator.`,
        moduleDisabled: true,
        moduleKey,
      });
      return;
    }
    next();
  };
}
