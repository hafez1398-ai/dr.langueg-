import { describe, it, expect } from 'vitest';
import { resolveOriginFrom, parseOriginOverride, type OriginInputs } from '@/lib/app-origin';
import { buildStandaloneUrl, sanitizeStandalonePath, maskStandaloneUrl, isSandboxPreviewOrigin } from '@/lib/standalone-link';

const base: OriginInputs = {
  url: 'http://localhost:3000/api/app-url',
  host: null,
  forwardedHost: null,
  forwardedProto: null,
  sandboxId: null,
  port: null,
  override: null,
};

describe('resolveOriginFrom (app public origin)', () => {
  it('uses the request origin for local development', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000' });
    expect(r).toEqual({ origin: 'http://localhost:3000', source: 'request' });
  });

  it('prefers an e2b preview host seen on the request inside a sandbox', () => {
    const r = resolveOriginFrom({ ...base, host: '3000-abc123.e2b.app', sandboxId: 'abc123' });
    expect(r).toEqual({ origin: 'https://3000-abc123.e2b.app', source: 'host' });
  });

  it('falls back to the sandbox preview hostname when the request host is internal', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000', sandboxId: 'iv6410f5dwa54yunmrkqb' });
    expect(r).toEqual({ origin: 'https://3000-iv6410f5dwa54yunmrkqb.e2b.app', source: 'sandbox' });
  });

  it('never returns the host page domain while running inside a sandbox', () => {
    const r = resolveOriginFrom({ ...base, url: 'http://localhost:3001/', host: 'arena.ai', forwardedHost: 'arena.ai', sandboxId: 'abc123', port: '3001' });
    expect(r.origin).toBe('https://3001-abc123.e2b.app');
    expect(r.origin).not.toContain('arena.ai');
  });

  it('honours x-forwarded-host when it is the e2b preview host', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000', forwardedHost: '3000-abc.e2b.app', forwardedProto: 'https', sandboxId: 'abc' });
    expect(r).toEqual({ origin: 'https://3000-abc.e2b.app', source: 'forwarded-host' });
  });

  it('derives the listening port from an e2b host embedded port', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000', sandboxId: 'abc', port: null, forwardedHost: '8080-abc.e2b.app' });
    expect(r.origin).toBe('https://8080-abc.e2b.app');
  });

  it('lets APP_PUBLIC_URL override win (custom domain deployment)', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000', sandboxId: 'abc', override: 'https://lingua.example.com/' });
    expect(r).toEqual({ origin: 'https://lingua.example.com', source: 'override' });
  });

  it('ignores an invalid override and falls back to the request origin', () => {
    const r = resolveOriginFrom({ ...base, host: 'localhost:3000', override: 'not a url' });
    expect(r.origin).toBe('http://localhost:3000');
  });

  it('uses a public custom-domain host outside a sandbox', () => {
    const r = resolveOriginFrom({ ...base, url: 'http://localhost:3000/', host: 'lingua.example.com', forwardedProto: 'https' });
    expect(r).toEqual({ origin: 'https://lingua.example.com', source: 'host' });
  });

  it('rejects non-http(s) overrides', () => {
    expect(parseOriginOverride('javascript:alert(1)')).toBeNull();
    expect(parseOriginOverride('ftp://example.com')).toBeNull();
    expect(parseOriginOverride('https://example.com/path')).toBe('https://example.com');
  });
});

describe('standalone link helpers', () => {
  it('opens the dashboard directly for root/auth/unsafe paths', () => {
    expect(sanitizeStandalonePath('/')).toBe('/dashboard');
    expect(sanitizeStandalonePath('/login')).toBe('/dashboard');
    expect(sanitizeStandalonePath('/register')).toBe('/dashboard');
    expect(sanitizeStandalonePath('//evil.com/x')).toBe('/dashboard');
    expect(sanitizeStandalonePath('about:srcdoc')).toBe('/dashboard');
    expect(sanitizeStandalonePath('')).toBe('/dashboard');
  });

  it('keeps a valid app route', () => {
    expect(sanitizeStandalonePath('/dashboard')).toBe('/dashboard');
    expect(sanitizeStandalonePath('/lessons/l-01')).toBe('/lessons/l-01');
    expect(sanitizeStandalonePath('/vocabulary/review')).toBe('/vocabulary/review');
  });

  it('builds a direct link with the session token in the fragment (never the query)', () => {
    const url = buildStandaloneUrl({ origin: 'https://3000-abc.e2b.app', pathname: '/dashboard', token: 'eyJhbGciOi.abc-DEF_123' });
    expect(url).toBe('https://3000-abc.e2b.app/dashboard#lingua_token=eyJhbGciOi.abc-DEF_123');
    expect(url).not.toContain('?lingua_token');
  });

  it('omits the token when missing and never fabricates an origin', () => {
    expect(buildStandaloneUrl({ origin: 'https://3000-abc.e2b.app', pathname: '/', token: null })).toBe('https://3000-abc.e2b.app/dashboard');
    expect(buildStandaloneUrl({ origin: '', pathname: '/dashboard', token: 'x' })).toBe('');
    expect(buildStandaloneUrl({ origin: 'javascript:alert(1)', pathname: '/dashboard', token: 'x' })).toBe('');
  });

  it('masks the token for display', () => {
    expect(maskStandaloneUrl('https://3000-abc.e2b.app/dashboard#lingua_token=secret123')).toBe('https://3000-abc.e2b.app/dashboard#lingua_token=••••••');
    expect(maskStandaloneUrl('https://3000-abc.e2b.app/dashboard')).toBe('https://3000-abc.e2b.app/dashboard');
  });

  it('flags e2b sandbox preview hosts (private traffic pipeline) vs real domains', () => {
    expect(isSandboxPreviewOrigin('https://3000-abc.e2b.app')).toBe(true);
    expect(isSandboxPreviewOrigin('https://lingua.example.com')).toBe(false);
    expect(isSandboxPreviewOrigin('http://localhost:3000')).toBe(false);
    expect(isSandboxPreviewOrigin('')).toBe(false);
    expect(isSandboxPreviewOrigin('not a url')).toBe(false);
  });
});
