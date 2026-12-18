import { ok, withPublic } from '@/lib/api';
import { resolveOriginDetailed } from '@/lib/app-origin';

export const runtime = 'nodejs';

/**
 * GET /api/app-url → the app's own direct origin, derived from the request and
 * the sandbox environment (see lib/app-origin.ts). Used by the client to build
 * the standalone-version link — never from `window.location` inside a preview
 * iframe (which would point at the host page, not at the app).
 */
export const GET = withPublic(async ({ req }) => {
  const { origin, source } = resolveOriginDetailed(req);
  return ok({ origin, source, dashboardPath: '/dashboard' });
});
