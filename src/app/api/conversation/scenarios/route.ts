import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { SCENARIOS } from '@/lib/ai/scenarios';

export const runtime = 'nodejs';

/** GET /api/conversation/scenarios → all scenarios + the learner's history stats */
export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const stats = db
    .prepare(
      `SELECT scenario_id, COUNT(*) sessions, COALESCE(MAX(score), 0) best_score, COALESCE(MAX(ended_at), '') last_at
       FROM conversation_sessions WHERE user_id = ? AND status = 'completed' GROUP BY scenario_id`,
    )
    .all(user.id) as Array<{ scenario_id: string; sessions: number; best_score: number; last_at: string }>;
  const map = new Map(stats.map((s) => [s.scenario_id, s]));

  return ok({
    scenarios: SCENARIOS.map((s) => ({
      id: s.id, titleFa: s.titleFa, titleEn: s.titleEn, descriptionFa: s.descriptionFa, level: s.level, icon: s.icon, accent: s.accent,
      personaName: s.personaName, personaRoleFa: s.personaRoleFa, goalFa: s.goalFa, steps: s.steps.length,
      keyPhrases: s.keyPhrases,
      done: map.get(s.id)?.sessions ?? 0, bestScore: map.get(s.id)?.best_score ?? 0, lastAt: map.get(s.id)?.last_at ?? null,
    })),
  });
});
