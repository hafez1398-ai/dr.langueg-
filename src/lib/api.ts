import { NextResponse } from 'next/server';
import { getSessionUser, type Role, type SessionUser } from '@/lib/auth';
import { getDb, type DB } from '@/lib/db';
import { getFeatures, isMaintenanceOn } from '@/lib/settings';

/**
 * API helpers: uniform JSON responses, auth guards, error handling, rate limiting.
 */

/**
 * Every API response is per-user and must never be stored by a browser cache,
 * service worker or intermediary proxy — a cached 401 (e.g. from a visit before
 * login) would otherwise be replayed for the same URL after a successful login,
 * making the session look broken ("اتصال نشست برقرار نشد").
 */
const NO_STORE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  Vary: 'Authorization, Cookie, X-Lingua-Token',
} as const;

function withNoStore(init?: ResponseInit): ResponseInit {
  return {
    ...init,
    headers: { ...NO_STORE, ...(init?.headers || {}) },
  };
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true, data }, withNoStore(init));
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ ok: false, error: message, ...(extra ? { details: extra } : {}) }, withNoStore({ status }));
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    return (body ?? {}) as T;
  } catch {
    throw new ApiError('بدنهٔ درخواست معتبر نیست (JSON نامعتبر).', 400);
  }
}

type Handler<C> = (ctx: { user: SessionUser; req: Request; params: C }) => Promise<NextResponse> | NextResponse;
/** Shape of the 2nd argument Next.js passes to route handlers (params are a Promise in Next 15). */
type RouteContext<C> = { params: Promise<C> };

/** Wrap a route handler with auth + error handling. */
export function withAuth<C = Record<string, string>>(handler: Handler<C>, opts: { roles?: Role[] } = {}) {
  return async (req: Request, context: RouteContext<C>): Promise<NextResponse> => {
    try {
      const user = await getSessionUser(req);
      if (!user) return fail('برای ادامه باید وارد حساب کاربری شوید.', 401);
      if (opts.roles && !opts.roles.includes(user.role)) {
        return fail('شما به این بخش دسترسی ندارید.', 403);
      }
      const params = ((await context?.params) ?? ({} as C)) as C;
      // Feature flags + maintenance mode are enforced centrally for every
      // authenticated API request (admins bypass so they can configure).
      const blocked = guardRequestPath(user, new URL(req.url).pathname);
      if (blocked) return blocked;
      return await handler({ user, req, params });
    } catch (err) {
      return handleError(err);
    }
  };
}

export function withPublic<C = Record<string, string>>(handler: (ctx: { req: Request; params: C }) => Promise<NextResponse> | NextResponse) {
  return async (req: Request, context: RouteContext<C>): Promise<NextResponse> => {
    try {
      const params = ((await context?.params) ?? ({} as C)) as C;
      return await handler({ req, params });
    } catch (err) {
      return handleError(err);
    }
  };
}

export function handleError(err: unknown): NextResponse {
  if (err instanceof ApiError) return fail(err.message, err.status);
  console.error('[api] unhandled error:', err);
  const message = process.env.NODE_ENV === 'production' ? 'خطای داخلی سرور. لطفاً دوباره تلاش کنید.' : `خطای سرور: ${err instanceof Error ? err.message : String(err)}`;
  return fail(message, 500);
}

// ───────────────────────────── Feature-flag + maintenance enforcement ─────────────────────────────
/**
 * API path → feature flag mapping. A flag switched off in the admin panel hides
 * the nav item AND blocks the matching API routes (403 for non-admin roles), so
 * a direct call or bookmark cannot bypass the switch. Admin routes live under
 * /api/admin and are never gated.
 */
const FEATURE_PREFIXES: Array<{ prefix: string; feature: 'aiTutor' | 'conversationLab' | 'pronunciationLab' | 'stories' | 'classes' }> = [
  { prefix: '/api/tutor', feature: 'aiTutor' },
  { prefix: '/api/conversation', feature: 'conversationLab' },
  { prefix: '/api/pronunciation', feature: 'pronunciationLab' },
  { prefix: '/api/stories', feature: 'stories' },
  { prefix: '/api/classes', feature: 'classes' },
];

/**
 * Enforce feature flags + maintenance mode for a request path. Returns an error
 * response when the request must be blocked, or null when it may proceed.
 * Exported so route handlers and tests can use the exact same policy.
 */
export function guardRequestPath(user: SessionUser, pathname: string): NextResponse | null {
  if (user.role === 'admin') return null;
  if (pathname.startsWith('/api/admin')) return null;
  try {
    const db = getDbSafe();
    if (!db) return null;
    if (isMaintenanceOn(db)) {
      return fail('سامانه موقتاً در حال به‌روزرسانی است. لطفاً چند دقیقهٔ دیگر دوباره تلاش کن.', 503);
    }
    const hit = FEATURE_PREFIXES.find((f) => pathname === f.prefix || pathname.startsWith(`${f.prefix}/`) || pathname.startsWith(`${f.prefix}?`));
    if (hit) {
      const features = getFeatures(db);
      if (features[hit.feature] === false) {
        return fail('این قابلیت در حال حاضر توسط مدیر سیستم غیرفعال شده است.', 403, { feature: hit.feature });
      }
    }
  } catch {
    /* an unreadable settings table must never take the API down */
  }
  return null;
}

function getDbSafe(): DB | null {
  try {
    return getDb();
  } catch {
    return null;
  }
}

// ───────────────────────────── Rate limiting (in-memory sliding window) ─────────────────────────────
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    const retryAfterSec = Math.ceil((windowMs - (now - arr[0])) / 1000);
    buckets.set(key, arr);
    return { allowed: false, retryAfterSec };
  }
  arr.push(now);
  buckets.set(key, arr);
  // opportunistic cleanup
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function enforceRateLimit(key: string, limit: number, windowMs: number, messageFa = 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.'): void {
  const r = rateLimit(key, limit, windowMs);
  if (!r.allowed) {
    throw new ApiError(`${messageFa} (${r.retryAfterSec} ثانیه دیگر)`, 429);
  }
}
