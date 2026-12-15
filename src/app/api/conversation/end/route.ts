import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { finalizeConversation } from '@/lib/ai/conversation-server';
import { recordSkillEvidence } from '@/lib/learning/engine';

export const runtime = 'nodejs';

/** POST /api/conversation/end → end the session early and return the report */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<{ sessionId?: string }>(req);
  const sessionId = body.sessionId || '';
  const session = db.prepare(`SELECT id, scenario_id, status, turns FROM conversation_sessions WHERE id = ? AND user_id = ?`).get(sessionId, user.id) as
    | { id: string; scenario_id: string; status: string; turns: number }
    | undefined;
  if (!session) return fail('جلسهٔ مکالمه پیدا نشد.', 404);

  const fin = finalizeConversation(db, user.id, sessionId);
  const userTurns = Math.floor(session.turns / 2);
  if (userTurns >= 2) recordSkillEvidence(db, user.id, 'speaking', Math.max(40, fin.report?.score || 50), 0.1);

  return ok({ report: fin.report, activity: fin.activity });
});
