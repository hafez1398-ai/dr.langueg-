'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { apiGet } from '@/lib/client-api';
import { getAuthToken } from '@/lib/auth-client';
import { Spinner } from '@/components/ui';

interface MeUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

/**
 * Client-side auth gate for the (app) area.
 *
 * The server layout can only see the session cookie. When cookies are blocked
 * (embedded preview / privacy mode), the session lives as a Bearer token in
 * sessionStorage instead — so the gate verifies the session through
 * `/api/auth/me` (cookie OR bearer) before rendering the protected UI.
 */
export function AuthGate({ initialUser, children }: { initialUser: MeUser | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<MeUser | null>(initialUser);
  const [checking, setChecking] = useState(!initialUser);

  useEffect(() => {
    if (initialUser) return;
    let cancelled = false;
    (async () => {
      // Skip the round-trip if we don't even hold a token and the server saw no cookie.
      if (!getAuthToken()) {
        if (!cancelled) window.location.replace(`/login?next=${encodeURIComponent(pathname || '/dashboard')}`);
        return;
      }
      try {
        const d = await apiGet<{ user: MeUser }>('/api/auth/me');
        if (cancelled) return;
        if (d?.user) {
          setUser(d.user);
          setChecking(false);
        } else {
          window.location.replace(`/login?next=${encodeURIComponent(pathname || '/dashboard')}`);
        }
      } catch {
        if (!cancelled) window.location.replace(`/login?next=${encodeURIComponent(pathname || '/dashboard')}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialUser, pathname]);

  // Role-based area guards (defense in depth on the client; APIs enforce roles server-side too).
  useEffect(() => {
    if (!user) return;
    if (pathname.startsWith('/admin') && user.role !== 'admin') window.location.replace('/dashboard');
    else if (pathname.startsWith('/teacher') && user.role !== 'admin' && user.role !== 'teacher') window.location.replace('/dashboard');
  }, [user, pathname]);

  if (checking && !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)]">
        <div className="flex flex-col items-center gap-3 text-[var(--fg-muted)]">
          <Spinner className="h-8 w-8 text-brand-500" />
          <p className="text-xs font-semibold">در حال بررسی نشست…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
