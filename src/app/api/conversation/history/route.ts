import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { getScenario } from '@/lib/ai/scenarios';

export const runtime = 'nodejs';

/** GET /api/conversation/history → recent conversation sessions */
export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT id, scenario_id, status, turns, score, started_at, ended_at FROM conversation_sessions WHERE user_id = ? ORDER BY started_at DESC LIMIT 20`)
    .all(user.id) as Array<{ id: string; scenario_id: string; status: string; turns: number; score: number; started_at: string; ended_at: string | null }>;
  return ok({
    sessions: rows.map((r) => ({
      id: r.id, scenarioId: r.scenario_id, scenarioTitleFa: getScenario(r.scenario_id)?.titleFa || r.scenario_id,
      status: r.status, turns: Math.floor(r.turns / 2), score: r.score, startedAt: r.started_at, endedAt: r.ended_at,
    })),
  });
});
