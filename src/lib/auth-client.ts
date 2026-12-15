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
  return token ? { Authorization: `Bearer ${token}` } : {};
}
