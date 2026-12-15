'use client';

import { authHeaders, clearAuthToken } from '@/lib/auth-client';

/** Typed fetch wrapper for client components. All API responses are { ok, data | error }. */

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function apiFetch<T>(url: string, opts: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(opts.headers || {}) },
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کن.');
  }
  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = null;
  }
  if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    clearAuthToken();
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || `خطای سرور (${res.status})`);
  }
  return json.data as T;
}

export const apiGet = <T,>(url: string) => apiFetch<T>(url);
export const apiPost = <T,>(url: string, body?: unknown) => apiFetch<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const apiPut = <T,>(url: string, body?: unknown) => apiFetch<T>(url, { method: 'PUT', body: JSON.stringify(body ?? {}) });
export const apiPatch = <T,>(url: string, body?: unknown) => apiFetch<T>(url, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
export const apiDelete = <T,>(url: string) => apiFetch<T>(url, { method: 'DELETE' });
