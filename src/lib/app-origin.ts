/**
 * Canonical public origin of the running app.
 *
 * The app can be reached through several hosts: the Arena/E2B preview proxy
 * (`https://<port>-<sandboxId>.e2b.app`), a custom domain, or localhost during
 * development. Standalone links must NEVER be built from `window.location`
 * inside the app: when the app runs inside a preview iframe (sandboxed with an
 * opaque origin, or proxied through the host page) that URL is the *host
 * page's* address — not the app's own URL, so opening the copied link lands on
 * the Arena workspace instead of LINGUA AI.
 *
 * `resolvePublicOrigin(req)` derives the app's direct origin from the request
 * itself (and the sandbox environment):
 *  1. an explicit `APP_PUBLIC_URL` operator override (custom domain),
 *  2. a `*.e2b.app` preview host seen on the request (x-forwarded-host / host),
 *  3. the E2B preview hostname of this sandbox: `https://<port>-<E2B_SANDBOX_ID>.e2b.app`,
 *  4. a public custom-domain host seen on the request (non-sandbox deployments),
 *  5. the request's own origin (local development).
 * Inside an E2B sandbox it never returns the host page's domain — only the
 * sandbox's own preview host.
 */

export type OriginSource = 'override' | 'forwarded-host' | 'host' | 'sandbox' | 'request';

export interface OriginInputs {
  /** Request URL as seen by the server (scheme + host may be internal). */
  url: string;
  /** `Host` header of the request. */
  host: string | null;
  /** `x-forwarded-host` header of the request (first hop wins). */
  forwardedHost: string | null;
  /** `x-forwarded-proto` header of the request. */
  forwardedProto: string | null;
  /** E2B sandbox id (env `E2B_SANDBOX_ID`), when running in a sandbox. */
  sandboxId?: string | null;
  /** Fallback listening port (env `PORT`), when not present on the host header. */
  port?: string | null;
  /** Explicit operator override (env `APP_PUBLIC_URL`). */
  override?: string | null;
}

export interface ResolvedOrigin {
  origin: string;
  source: OriginSource;
}

function firstValue(v: string | null | undefined): string | null {
  if (!v) return null;
  const first = String(v).split(',')[0].trim();
  return first || null;
}

function hostName(host: string): string {
  const h = host.toLowerCase();
  if (h.startsWith('[')) {
    const end = h.indexOf(']');
    return end > 0 ? h.slice(0, end + 1) : h;
  }
  return h.split(':')[0];
}

/** Loopback / container-internal hosts that are not reachable by a user's browser. */
function isInternalHost(host: string): boolean {
  const name = hostName(host);
  return (
    name === 'localhost' ||
    name === '127.0.0.1' ||
    name === '0.0.0.0' ||
    name === '::1' ||
    name === '[::1]' ||
    name === 'e2b.local' ||
    name.endsWith('.local')
  );
}

function isE2bPreviewHost(host: string): boolean {
  return hostName(host).endsWith('.e2b.app');
}

function portFromHost(host: string | null): string | null {
  if (!host) return null;
  const m = host.match(/:(\d+)$/);
  return m ? m[1] : null;
}

/** E2B preview hosts embed the port: `<port>-<sandboxId>.e2b.app`. */
function portFromE2bHost(host: string | null): string | null {
  if (!host) return null;
  const m = hostName(host).match(/^(\d+)-[a-z0-9]+$/);
  return m ? m[1] : null;
}

/** Parse an explicit override URL into an origin, or null when invalid. */
export function parseOriginOverride(value: string | null | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.host) return null;
    return u.origin;
  } catch {
    return null;
  }
}

/** Derive the app's own public origin from request inputs. Pure — easy to test. */
export function resolveOriginFrom(i: OriginInputs): ResolvedOrigin {
  const override = parseOriginOverride(i.override);
  if (override) return { origin: override, source: 'override' };

  const xfHost = firstValue(i.forwardedHost);
  const host = firstValue(i.host);
  const xfProto = firstValue(i.forwardedProto)?.toLowerCase() || null;

  let urlProto: string | null = null;
  let urlHost: string | null = null;
  let urlPort: string | null = null;
  try {
    const u = new URL(i.url);
    urlProto = u.protocol.replace(':', '').toLowerCase() || null;
    urlHost = u.host || null;
    urlPort = u.port || null;
  } catch {
    /* malformed — ignore */
  }

  const sandboxId = (i.sandboxId || '').trim();

  if (sandboxId) {
    // 1) A direct preview host on the request (what the browser actually used).
    if (xfHost && isE2bPreviewHost(xfHost)) return { origin: `https://${xfHost}`, source: 'forwarded-host' };
    if (host && isE2bPreviewHost(host)) return { origin: `https://${host}`, source: 'host' };
    // 2) E2B preview hostname for this sandbox + listening port. A non-e2b host
    //    header inside a sandbox could be the host page's domain — never use it.
    const port =
      portFromHost(host) ||
      portFromHost(xfHost) ||
      portFromE2bHost(host) ||
      portFromE2bHost(xfHost) ||
      urlPort ||
      (i.port || '').trim() ||
      '3000';
    return { origin: `https://${port}-${sandboxId}.e2b.app`, source: 'sandbox' };
  }

  // 3) Outside a sandbox: a public host on the request, else the request origin.
  if (xfHost && !isInternalHost(xfHost)) {
    const proto = xfProto === 'http' || xfProto === 'https' ? xfProto : isE2bPreviewHost(xfHost) ? 'https' : urlProto || 'http';
    return { origin: `${proto}://${xfHost}`, source: 'forwarded-host' };
  }
  if (host && !isInternalHost(host)) {
    const proto = xfProto === 'http' || xfProto === 'https' ? xfProto : urlProto || 'http';
    return { origin: `${proto}://${host}`, source: 'host' };
  }
  const proto = xfProto === 'https' || xfProto === 'http' ? xfProto : urlProto || 'http';
  const reqHost = host || xfHost || urlHost || 'localhost';
  return { origin: `${proto}://${reqHost}`, source: 'request' };
}

/** Resolve the app's public origin + how it was derived, for a live request. */
export function resolveOriginDetailed(req: Request): ResolvedOrigin {
  return resolveOriginFrom({
    url: req.url,
    host: req.headers.get('host'),
    forwardedHost: req.headers.get('x-forwarded-host'),
    forwardedProto: req.headers.get('x-forwarded-proto'),
    sandboxId: process.env.E2B_SANDBOX_ID || null,
    port: process.env.PORT || null,
    override: process.env.APP_PUBLIC_URL || null,
  });
}

/** Resolve the app's public origin for a live incoming request. */
export function resolvePublicOrigin(req: Request): string {
  return resolveOriginDetailed(req).origin;
}
