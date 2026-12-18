import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

/**
 * Route protection middleware (Edge runtime).
 * - Public: landing, login, register, static assets, most /api/auth/*
 * - Protected pages render the app shell; the client AuthGate verifies the session
 *   (cookie OR Bearer token from sessionStorage — cookie-less fallback for embedded
 *   preview contexts where cookies are blocked) and redirects to /login if missing.
 * - /api/admin and /api/teacher APIs are guarded here for defense in depth using
 *   either the cookie or an Authorization: Bearer token; route handlers re-verify.
 */

const SESSION_COOKIE = 'lingua_session';
const PUBLIC_PAGES = ['/', '/login', '/register', '/pricing', '/about'];
const PUBLIC_API = ['/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/health', '/api/plans', '/api/site-config', '/api/app-url'];

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || 'lingua-ai-dev-secret-change-me-in-production-0123456789';
  return new TextEncoder().encode(secret);
}

function tokenFromRequest(req: NextRequest): string | undefined {
  const auth = req.headers.get('authorization');
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, '').trim();
    if (t) return t;
  }
  const alt = req.headers.get('x-lingua-token');
  if (alt && alt.trim()) return alt.trim();
  const q = req.nextUrl.searchParams.get('lingua_token');
  if (q && /^[A-Za-z0-9._-]+$/.test(q)) return q;
  return req.cookies.get(SESSION_COOKIE)?.value;
}

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0', Vary: 'Authorization, Cookie, X-Lingua-Token' };

/**
 * CORS for the token-based API.
 * - `Access-Control-Allow-Origin: *` (no Allow-Credentials): any page may call
 *   the API with an explicit Bearer token, but browsers never attach cookies
 *   cross-origin under `*`, so this cannot be abused for CSRF with a victim's
 *   session. Sessions themselves still travel via HttpOnly cookie (same-origin)
 *   or via the Bearer token (cookie-less embeds).
 * - Lets embedded previews on opaque/foreign origins (`Origin: null`) reach the
 *   API when Chrome blocks third-party cookies inside the iframe.
 */
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Lingua-Token',
  'Access-Control-Max-Age': '600',
};

async function getRole(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip static & internal assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/icon') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff2?|txt)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const token = tokenFromRequest(req);

  // API routes: public ones pass; protected ones are enforced inside the route handlers (withAuth).
  // Here we only guard admin/teacher APIs for defense in depth.
  if (pathname.startsWith('/api')) {
    // CORS preflight (custom headers like Authorization / X-Lingua-Token trigger it).
    if (req.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: { ...CORS_HEADERS, ...NO_STORE } });
    }
    const pass = NextResponse.next();
    for (const [k, v] of Object.entries(CORS_HEADERS)) pass.headers.set(k, v);
    pass.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    if (PUBLIC_API.some((p) => pathname === p || pathname.startsWith(p + '/'))) return pass;
    if (pathname.startsWith('/api/admin')) {
      const role = await getRole(token);
      if (role !== 'admin') return NextResponse.json({ ok: false, error: 'دسترسی غیرمجاز.' }, { status: 403, headers: { ...NO_STORE, ...CORS_HEADERS } });
    }
    if (pathname.startsWith('/api/teacher')) {
      const role = await getRole(token);
      if (role !== 'admin' && role !== 'teacher') return NextResponse.json({ ok: false, error: 'دسترسی غیرمجاز.' }, { status: 403, headers: { ...NO_STORE, ...CORS_HEADERS } });
    }
    return pass;
  }

  // Public pages always allowed
  if (PUBLIC_PAGES.includes(pathname)) {
    return NextResponse.next();
  }

  // Protected pages: when a cookie session exists we can guard roles right here
  // (fast redirect, no flash of protected UI). Without a cookie the session may
  // still live in sessionStorage (Bearer fallback) — the client AuthGate decides.
  const cookieToken = req.cookies.get(SESSION_COOKIE)?.value;
  if (cookieToken) {
    const role = await getRole(cookieToken);
    if (!role) {
      // Stale/invalid cookie: do NOT bounce to /login here — a valid Bearer
      // token may still exist in client storage (cookie-less fallback), and
      // redirecting would fight the client TokenRedirect (redirect loop).
      // The AuthGate on the page verifies cookie-or-token and decides.
      return NextResponse.next();
    }
    if (pathname.startsWith('/admin') && role !== 'admin') {
      const url = req.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
    if (pathname.startsWith('/teacher') && role !== 'admin' && role !== 'teacher') {
      const url = req.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
