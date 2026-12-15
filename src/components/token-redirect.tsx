'use client';

import { useEffect } from 'react';
import { getAuthToken, authHeaders, clearAuthToken } from '@/lib/auth-client';

/**
 * If a cookie-less session token exists in storage and the server didn't see a
 * cookie (so it rendered the public page), verify it and jump to the app.
 * Renders nothing.
 */
export function TokenRedirect({ to = '/dashboard' }: { to?: string }) {
  useEffect(() => {
    if (!getAuthToken()) return;
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin', headers: { ...authHeaders() } })
      .then((r) => {
        if (cancelled) return;
        if (r.ok) window.location.replace(to);
        else if (r.status === 401) clearAuthToken();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [to]);
  return null;
}
