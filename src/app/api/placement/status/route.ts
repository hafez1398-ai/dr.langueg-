import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/placement/status → latest completed result (if any) */
export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const latest = db.prepare(`SELECT id, status, result_level, result_json, completed_at, started_at FROM placement_sessions WHERE user_id = ? ORDER BY started_at DESC LIMIT 1`).get(user.id) as
    | { id: string; status: string; result_level: string | null; result_json: string | null; completed_at: string | null; started_at: string }
    | undefined;
  if (!latest) return ok({ hasResult: false, inProgress: false });
  return ok({
    hasResult: latest.status === 'completed',
    inProgress: latest.status === 'in_progress',
    sessionId: latest.id,
    result: latest.result_json ? safeJson<Record<string, unknown>>(latest.result_json, {}) : null,
    completedAt: latest.completed_at,
  });
});
