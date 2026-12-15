'use client';

import { useEffect } from 'react';
import { getAuthToken, checkSession, clearAuthToken } from '@/lib/auth-client';

/**
 * If a cookie-less session token exists in storage and the server didn't see a
 * cookie (so it rendered the public page), verify it and jump to the app.
 * Renders nothing.
 */
export function TokenRedirect({ to = '/dashboard' }: { to?: string }) {
  useEffect(() => {
    if (!getAuthToken()) return;
    let cancelled = false;
    checkSession()
      .then((state) => {
        if (cancelled) return;
        if (state === 'ok') window.location.replace(to);
        else if (state === 'unauthorized') clearAuthToken();
        // 'error' (network/5xx): keep the token and stay put — try again later.
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [to]);
  return null;
}
