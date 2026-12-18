import { getDb, todayStr } from '@/lib/db';
import { getEntitlements } from '@/lib/settings';
import { withAuth, ok, readJson, fail, enforceRateLimit } from '@/lib/api';
import { startConversation } from '@/lib/ai/conversation';
import { getScenario } from '@/lib/ai/scenarios';

export const runtime = 'nodejs';

interface Body {
  scenarioId?: string;
}

/** POST /api/conversation/start → create a conversation session + opening line */
export const POST = withAuth(async ({ user, req }) => {
  enforceRateLimit(`conv-start:${user.id}`, 20, 60_000);
  const body = await readJson<Body>(req);
  const scenarioId = body.scenarioId || 'introducing-yourself';
  const scenario = getScenario(scenarioId);
  if (!scenario) return fail('سناریوی مکالمه پیدا نشد.', 404);

  const db = getDb();
  // Quotas derived from admin limits × the learner's active plan (expired plans fall back to free).
  const planRow = db.prepare(`SELECT plan, plan_expires_at FROM users WHERE id = ?`).get(user.id) as { plan: string; plan_expires_at: string | null } | undefined;
  const entitlements = getEntitlements(db, planRow || {});
  const dailyLimit = Math.max(1, entitlements.conversationDailySessions);
  const startedToday = db
    .prepare(`SELECT COUNT(*) c FROM conversation_sessions WHERE user_id = ? AND started_at >= ?`)
    .get(user.id, `${todayStr()}T00:00:00.000Z`) as { c: number };
  if (startedToday.c >= dailyLimit) {
    return fail(`سهمیهٔ روزانهٔ مکالمه (${dailyLimit} جلسه) تمام شده است. فردا دوباره امتحان کن یا طرح خود را ارتقا بده.`, 429);
  }
  // Limit active sessions per user
  const active = db.prepare(`SELECT id FROM conversation_sessions WHERE user_id = ? AND status = 'active' ORDER BY started_at`).all(user.id) as Array<{ id: string }>;
  const maxActive = Math.max(1, entitlements.maxActiveConversations);
  if (active.length >= maxActive) {
    const excess = active.slice(0, active.length - maxActive + 1);
    for (const oldest of excess) {
      db.prepare(`UPDATE conversation_sessions SET status = 'completed', ended_at = ? WHERE id = ?`).run(new Date().toISOString(), oldest.id);
    }
  }

  const { sessionId, opening } = startConversation(db, user.id, scenarioId, user.name);
  return ok({
    sessionId,
    scenario: {
      id: scenario.id, titleFa: scenario.titleFa, titleEn: scenario.titleEn, descriptionFa: scenario.descriptionFa, level: scenario.level,
      icon: scenario.icon, accent: scenario.accent, personaName: scenario.personaName, personaRoleFa: scenario.personaRoleFa,
      goalFa: scenario.goalFa, keyPhrases: scenario.keyPhrases, stepCount: scenario.steps.length,
    },
    opening,
    suggestions: scenario.steps[0]?.suggestions ?? [],
  });
});
