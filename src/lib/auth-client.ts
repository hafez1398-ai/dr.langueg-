'use client';

/**
 * Client-side session token store (cookie-less fallback).
 *
 * Some embedded/preview contexts block third-party cookies, so the HttpOnly
 * session cookie never sticks. The login/register API also returns the signed
 * session token; we keep it in memory + sessionStorage (and localStorage as a
 * last resort when sessionStorage is unavailable, e.g. sandboxed iframes) and
 * send it as `Authorization: Bearer <token>` on every API call via client-api.ts.
 */

const KEY = 'lingua_token';
let memoryToken: string | null = null;
let urlAdopted = false;

/**
 * Standalone-tab handoff (used by the fullscreen helper when the app is embedded
 * in a frame that does not allow fullscreen). The helper opens the top-level app
 * with `?lingua_token=…`; here we adopt that token into this tab's own session
 * store and strip it from the address bar/history so it never lingers or leaks.
 */
export function adoptTokenFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const u = new URL(window.location.href);
    const q = u.searchParams.get('lingua_token');
    if (!q || !/^[A-Za-z0-9._-]+$/.test(q)) return false;
    memoryToken = q;
    safeSet('sessionStorage', q);
    safeSet('localStorage', q);
    nameSet(q);
    u.searchParams.delete('lingua_token');
    const clean = u.pathname + (u.search || '') + (u.hash || '');
    window.history.replaceState(window.history.state, '', clean);
    return true;
  } catch {
    return false;
  }
}

/**
 * Sandboxed iframes (opaque origin) throw SecurityError on sessionStorage,
 * localStorage AND document.cookie — but `window.name` stays readable and
 * survives same-frame navigations. It is the last-resort persistence layer.
 */
const NAME_PREFIX = 'lingua_token:';
function nameGet(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const v = window.name || '';
    return v.startsWith(NAME_PREFIX) ? v.slice(NAME_PREFIX.length) || null : null;
  } catch {
    return null;
  }
}
function nameSet(value: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (value) window.name = NAME_PREFIX + value;
    else if ((window.name || '').startsWith(NAME_PREFIX)) window.name = '';
  } catch {
    /* ignore */
  }
}

function safeGet(store: 'sessionStorage' | 'localStorage'): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const v = window[store].getItem(KEY);
    return v || null;
  } catch {
    return null;
  }
}

function safeSet(store: 'sessionStorage' | 'localStorage', value: string): void {
  try {
    if (typeof window !== 'undefined') window[store].setItem(KEY, value);
  } catch {
    /* storage blocked (opaque origin) — memory only */
  }
}

function safeRemove(store: 'sessionStorage' | 'localStorage'): void {
  try {
    if (typeof window !== 'undefined') window[store].removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return memoryToken;
  if (!urlAdopted) {
    urlAdopted = true;
    adoptTokenFromUrl();
  }
  if (memoryToken) return memoryToken;
  const stored = safeGet('sessionStorage') || safeGet('localStorage') || nameGet();
  if (stored) memoryToken = stored;
  return stored;
}

export function setAuthToken(token: string): void {
  memoryToken = token;
  safeSet('sessionStorage', token);
  safeSet('localStorage', token);
  nameSet(token);
}

export function clearAuthToken(): void {
  memoryToken = null;
  safeRemove('sessionStorage');
  safeRemove('localStorage');
  nameSet(null);
}

/** Headers to merge into API requests (adds Authorization only when a token exists). */
export function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  if (!token) return {};
  // Send the token in two carriers: `Authorization` is standard, but some proxies
  // strip it in transit — `X-Lingua-Token` gets through where that happens.
  return { Authorization: `Bearer ${token}`, 'X-Lingua-Token': token };
}

/**
 * Last-resort carrier: append the token to the URL as `?lingua_token=...` when
 * custom headers are being stripped end-to-end. The server accepts it in
 * `tokenFromHeader()`; routes ignore the extra query param.
 */
export function withTokenQuery(url: string): string {
  const token = getAuthToken();
  if (!token) return url;
  try {
    const u = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    if (u.searchParams.has('lingua_token')) return url;
    u.searchParams.set('lingua_token', token);
    return u.pathname + u.search + u.hash;
  } catch {
    return url;
  }
}

export type SessionCheck = 'ok' | 'unauthorized' | 'error';

export interface SessionCheckResult {
  state: SessionCheck;
  /** HTTP status of the last attempt (0 = network failure) — for diagnostics. */
  status: number;
}

/**
 * Check the current session through `/api/auth/me`.
 * - Sends the token via both `Authorization` and `X-Lingua-Token`.
 * - Bypasses HTTP caches (`cache: 'no-store'`) so a stale cached 401 can never
 *   re-appear right after a successful login.
 * - If the server answers 401 while we DO hold a token, retries once with the
 *   token in the query string — the last-resort carrier when a proxy strips
 *   custom headers end-to-end.
 * - Distinguishes a real 401 ('unauthorized' → token is dead, clear it) from a
 *   transient network/5xx failure ('error' → keep the token, retry later).
 */
export async function checkSessionDetailed(): Promise<SessionCheckResult> {
  const attempt = async (url: string, headers: Record<string, string>): Promise<Response | null> => {
    try {
      return await fetch(url, { credentials: 'same-origin', cache: 'no-store', headers });
    } catch {
      return null;
    }
  };
  let res = await attempt('/api/auth/me', { ...authHeaders() });
  if (res && res.status === 401 && getAuthToken()) {
    try {
      await res.body?.cancel();
    } catch {
      /* ignore */
    }
    res = await attempt(withTokenQuery('/api/auth/me'), {});
  }
  if (!res) return { state: 'error', status: 0 };
  if (res.ok) return { state: 'ok', status: res.status };
  return { state: res.status === 401 ? 'unauthorized' : 'error', status: res.status };
}

export async function checkSession(): Promise<SessionCheck> {
  return (await checkSessionDetailed()).state;
}

/** Convenience boolean wrapper around checkSession(). */
export async function verifySession(): Promise<boolean> {
  return (await checkSession()) === 'ok';
}
