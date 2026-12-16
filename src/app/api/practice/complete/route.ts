import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { completePracticeSession } from '@/lib/learning/practice';

export const runtime = 'nodejs';

interface Body {
  sessionId?: string;
  minutes?: number;
}

/**
 * POST /api/practice/complete → finalize a practice session.
 * Score, answered count and XP are derived from the answers stored during the
 * session; the client only supplies the session id (and optional duration).
 */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  if (!body.sessionId) return fail('جلسهٔ تمرین نامعتبر است.', 400);
  const res = completePracticeSession(db, { sessionId: body.sessionId, userId: user.id, minutes: Number(body.minutes) || undefined });
  if (!res.ok) return fail(res.message, res.status);
  return ok(res.data);
});
