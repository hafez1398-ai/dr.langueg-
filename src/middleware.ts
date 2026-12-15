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
const PUBLIC_API = ['/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/health', '/api/plans', '/api/site-config'];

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
  return req.cookies.get(SESSION_COOKIE)?.value;
}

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
    if (PUBLIC_API.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
    if (pathname.startsWith('/api/admin')) {
      const role = await getRole(token);
      if (role !== 'admin') return NextResponse.json({ ok: false, error: 'دسترسی غیرمجاز.' }, { status: 403 });
    }
    if (pathname.startsWith('/api/teacher')) {
      const role = await getRole(token);
      if (role !== 'admin' && role !== 'teacher') return NextResponse.json({ ok: false, error: 'دسترسی غیرمجاز.' }, { status: 403 });
    }
    return NextResponse.next();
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
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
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
