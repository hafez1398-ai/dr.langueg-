import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * Auth layer
 * ──────────
 * - Passwords hashed with bcrypt (10 rounds)
 * - Stateless JWT session in an HttpOnly, SameSite=Lax cookie (7 days)
 * - `jose` works in both Node and Edge runtimes (Next.js middleware)
 * - Role-based access: student | teacher | admin
 */

export const SESSION_COOKIE = 'lingua_session';
/** Secondary header carrying the same session token — some reverse proxies strip `Authorization`. */
export const TOKEN_HEADER = 'x-lingua-token';
const SESSION_DAYS = 7;

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || 'lingua-ai-dev-secret-change-me-in-production-0123456789';
  return new TextEncoder().encode(secret);
}

export type Role = 'student' | 'teacher' | 'admin';

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  level: string;
  /** Optional token version embedded in the JWT for session revocation. */
  tv?: number;
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const payload: Record<string, unknown> = { uid: user.id, email: user.email, name: user.name, role: user.role, level: user.level };
  if (typeof user.tv === 'number') payload.tv = user.tv;
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.uid || typeof payload.uid !== 'number') return null;
    return {
      id: payload.uid,
      email: String(payload.email || ''),
      name: String(payload.name || ''),
      role: (payload.role as Role) || 'student',
      level: String(payload.level || 'A1'),
      tv: typeof payload.tv === 'number' ? payload.tv : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Cookie policy
 * ─────────────
 * - `secure` is only set when the request actually reached us over HTTPS (or an
 *   explicit production flag is set). Forcing `Secure` on an HTTP-only origin makes
 *   the browser silently drop the cookie right after a successful login — the user
 *   then bounces back to /login forever.
 * - In cross-site iframe contexts (embedded previews) `SameSite=None; Secure` +
 *   `Partitioned` (CHIPS) are needed so the session survives third-party embedding.
 *   `SameSite=Lax` remains the default for normal top-level navigation.
 */
function isHttps(req?: Request): boolean {
  if (!req) return false;
  // Any HTTPS signal wins: reverse proxies may rewrite one header but not the others.
  const proto = req.headers.get('x-forwarded-proto');
  if (proto && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  const forwarded = req.headers.get('forwarded');
  if (forwarded && /proto=https/i.test(forwarded)) return true;
  const origin = req.headers.get('origin') || req.headers.get('referer');
  if (origin) {
    try {
      if (new URL(origin).protocol === 'https:') return true;
    } catch {
      /* ignore malformed header */
    }
  }
  try {
    return new URL(req.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function setSessionCookie(res: NextResponse, token: string, req?: Request): void {
  const https = isHttps(req);
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  if (https) {
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      partitioned: true,
      path: '/',
      maxAge,
    });
  } else {
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge,
    });
  }
}

export function clearSessionCookie(res: NextResponse, req?: Request): void {
  const https = isHttps(req);
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: https ? 'none' : 'lax',
    secure: https,
    partitioned: https,
    path: '/',
    maxAge: 0,
  });
}

/**
 * Extract a session token from the request. Three carriers are supported so the
 * session survives proxies that drop headers:
 *   1. `Authorization: Bearer <token>` (standard)
 *   2. `X-Lingua-Token: <token>`     (if `Authorization` is stripped in transit)
 *   3. `?token=<token>` query param  (last resort, if all custom headers are stripped)
 */
export function tokenFromHeader(req?: Request): string | null {
  if (!req) return null;
  const auth = req.headers.get('authorization');
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, '').trim();
    if (t) return t;
  }
  const alt = req.headers.get(TOKEN_HEADER);
  if (alt && alt.trim()) return alt.trim();
  try {
    const q = new URL(req.url).searchParams.get('lingua_token');
    if (q && /^[A-Za-z0-9._-]+$/.test(q)) return q;
  } catch {
    /* malformed URL — ignore */
  }
  return null;
}

/** Resolve a token into a live user (also verifies the account still exists and is active). */
export async function getUserFromToken(token: string | null | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const user = await verifySessionToken(token);
  if (!user) return null;
  // Confirm the user still exists and is active
  try {
    const db = getDb();
    const row = db.prepare(`SELECT id, email, name, role, level, status, token_version FROM users WHERE id = ?`).get(user.id) as
      | { id: number; email: string; name: string; role: Role; level: string; status: string; token_version: number | null }
      | undefined;
    if (!row || row.status !== 'active') return null;
    // Revocation check: tokens issued before a password reset / "revoke
    // sessions" carry an older tv (or none) and are rejected. A token without
    // a tv claim was issued before revocation existed and is accepted only
    // while the account has never been revoked (token_version === 0).
    const currentTv = Number(row.token_version || 0);
    const tokenTv = typeof user.tv === 'number' ? user.tv : 0;
    if (tokenTv !== currentTv) return null;
    return { id: row.id, email: row.email, name: row.name, role: row.role, level: row.level, tv: currentTv };
  } catch (err) {
    // Never fail silently here: a DB hiccup would otherwise look like an invalid session.
    console.error('[auth] session lookup failed:', err);
    return null;
  }
}

/**
 * Read the current user from cookies (server components) — or, when a Request is
 * passed, also from an `Authorization: Bearer <token>` header. The header path is
 * the cookie-less fallback for embedded/preview contexts where the browser refuses
 * to persist the session cookie.
 */
export async function getSessionUser(req?: Request): Promise<SessionUser | null> {
  const bearer = tokenFromHeader(req);
  if (bearer) {
    const u = await getUserFromToken(bearer);
    if (u) return u;
  }
  try {
    const store = await cookies();
    const cookieToken = store.get(SESSION_COOKIE)?.value;
    if (cookieToken) {
      const u = await getUserFromToken(cookieToken);
      if (u) return u;
    }
  } catch {
    /* cookies() unavailable in this context — fall through to null */
  }
  return null;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

/** Password policy: ≥ 8 chars, at least one letter and one digit. */
export function validatePassword(password: string): string | null {
  if (!password || password.length < 8) return 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
  if (!/[A-Za-z]/.test(password)) return 'رمز عبور باید حداقل یک حرف داشته باشد.';
  if (!/[0-9]/.test(password)) return 'رمز عبور باید حداقل یک عدد داشته باشد.';
  return null;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
