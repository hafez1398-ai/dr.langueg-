/**
 * Standalone-link helpers (pure, shared by client + tests).
 *
 * A standalone link always points at the app's own public origin (resolved
 * server-side, see `lib/app-origin.ts`) — never at `window.location` inside a
 * preview iframe, which is the host page's address. It opens the dashboard
 * directly and hands the current session over in the URL **fragment**
 * (`#lingua_token=…`): fragments are never sent to the server, never appear in
 * logs or in the `Referer` header, and `auth-client` strips them from the
 * address bar right after adopting them.
 */

export const STANDALONE_TOKEN_PARAM = 'lingua_token';
const TOKEN_RE = /^[A-Za-z0-9._-]+$/;

/** Pages that should always lead to the dashboard in the standalone tab. */
const NON_STANDALONE_PATHS = ['/', '/login', '/register', '/pricing'];

/**
 * Normalise the path for the standalone tab. Uses the current app route when it
 * is a plain app path; otherwise (root, auth pages, opaque/srcdoc frame paths,
 * anything unusual) defaults to `/dashboard` — the standalone URL must open the
 * dashboard directly.
 */
export function sanitizeStandalonePath(pathname?: string | null): string {
  const p = (pathname || '').trim();
  if (!p.startsWith('/') || p.startsWith('//')) return '/dashboard';
  if (NON_STANDALONE_PATHS.includes(p)) return '/dashboard';
  if (!/^\/[A-Za-z0-9\-_/]+$/.test(p)) return '/dashboard';
  if (p.length > 200) return '/dashboard';
  return p;
}

/**
 * Build the standalone URL: `${origin}${path}#lingua_token=…` (token optional).
 * Returns an empty string when the origin is invalid — never a fake/host URL.
 */
export function buildStandaloneUrl(params: { origin: string | null | undefined; pathname?: string | null; token?: string | null }): string {
  const origin = String(params.origin || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+$/i.test(origin)) return '';
  const path = sanitizeStandalonePath(params.pathname);
  const token = params.token && TOKEN_RE.test(params.token) ? params.token : null;
  return token ? `${origin}${path}#${STANDALONE_TOKEN_PARAM}=${encodeURIComponent(token)}` : `${origin}${path}`;
}

/** Mask the session token for display in the guide (never show it in plain text). */
export function maskStandaloneUrl(href: string): string {
  if (!href) return '';
  return href.replace(new RegExp(`(${STANDALONE_TOKEN_PARAM}=)[^&#]+`), '$1••••••');
}

/**
 * True when the origin is the E2B sandbox preview host (`*.e2b.app`).
 *
 * Those hosts are the *preview* pipeline: E2B sandbox traffic can be private
 * (requests must carry the sandbox's traffic access token, which only the
 * hosting platform's proxy has), so a pasted `e2b.app` URL opened in a normal
 * browser tab may answer 403 outside the platform. A truly public standalone
 * URL needs the app deployed on its own host/domain (`APP_PUBLIC_URL`).
 */
export function isSandboxPreviewOrigin(origin: string | null | undefined): boolean {
  const raw = String(origin || '').trim();
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return host.endsWith('.e2b.app');
  } catch {
    return false;
  }
}
