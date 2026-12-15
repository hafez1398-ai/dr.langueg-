import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/conversation/session?id=... → full transcript + report (for history/review) */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const id = url.searchParams.get('id') || '';
  if (!id) return fail('شناسهٔ جلسه لازم است.');
  const session = db.prepare(`SELECT id, scenario_id, status, turns, score, feedback_json, started_at, ended_at FROM conversation_sessions WHERE id = ? AND user_id = ?`).get(id, user.id) as
    | { id: string; scenario_id: string; status: string; turns: number; score: number; feedback_json: string | null; started_at: string; ended_at: string | null }
    | undefined;
  if (!session) return fail('جلسه پیدا نشد.', 404);

  const messages = db
    .prepare(`SELECT id, role, content, translation_fa, corrections_json, feedback_fa, created_at FROM conversation_messages WHERE session_id = ? ORDER BY id`)
    .all(id) as Array<Record<string, unknown>>;

  return ok({
    session: {
      id: session.id, scenarioId: session.scenario_id, status: session.status, turns: Math.floor(session.turns / 2), score: session.score,
      startedAt: session.started_at, endedAt: session.ended_at,
      report: session.feedback_json ? safeJson<Record<string, unknown>>(session.feedback_json, {}) : null,
    },
    messages: messages.map((m) => ({
      id: m.id, role: m.role, content: m.content, translationFa: m.translation_fa, feedbackFa: m.feedback_fa,
      corrections: safeJson<unknown[]>(String(m.corrections_json || '[]'), []), createdAt: m.created_at,
    })),
  });
});
