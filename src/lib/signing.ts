import crypto from 'node:crypto';

/**
 * Short-lived HMAC receipts
 * ─────────────────────────
 * Used for server-side grading flows where the browser holds an opaque token
 * between steps (lesson speaking result, vocabulary review card, practice
 * session). The token is signed with AUTH_SECRET and expires so a client can
 * never forge a "correct" outcome or replay an old one forever.
 *
 * Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256)
 */

function secret(): string {
  return process.env.AUTH_SECRET || 'lingua-ai-dev-secret-change-me-in-production-0123456789';
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

export function signPayload<T extends Record<string, unknown>>(payload: T, ttlMs: number): string {
  const body = { ...payload, exp: Date.now() + ttlMs };
  const encoded = b64url(JSON.stringify(body));
  const sig = crypto.createHmac('sha256', secret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPayload<T extends Record<string, unknown>>(token: string | null | undefined): T | null {
  if (!token || typeof token !== 'string') return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', secret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed as T;
  } catch {
    return null;
  }
}
