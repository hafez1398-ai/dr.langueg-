import { getDb, todayStr } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/admin/analytics?days=30 → learning analytics report */
export const GET = withAuth(
  async ({ req }) => {
    const db = getDb();
    const url = new URL(req.url);
    const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days') || 30)));
    const dayList: string[] = [];
    for (let i = days - 1; i >= 0; i--) dayList.push(todayStr(new Date(Date.now() - i * 86400000)));
    const start = `${dayList[0]}T00:00:00`;

    const activity = db.prepare(`SELECT day, COUNT(*) items, COUNT(DISTINCT user_id) users, COALESCE(SUM(minutes),0) minutes, COALESCE(SUM(xp),0) xp FROM activity_log WHERE day >= ? GROUP BY day`).all(dayList[0]) as Array<{ day: string; items: number; users: number; minutes: number; xp: number }>;
    const actMap = new Map(activity.map((a) => [a.day, a]));

    const skillAvg = db.prepare(`SELECT skill, ROUND(AVG(score),1) avg_score FROM user_skill_levels GROUP BY skill`).all() as Array<{ skill: string; avg_score: number }>;
    const kindSplit = db.prepare(`SELECT kind, COUNT(*) items, COALESCE(SUM(minutes),0) minutes, COALESCE(SUM(xp),0) xp FROM activity_log WHERE day >= ? GROUP BY kind ORDER BY items DESC`).all(dayList[0]) as Array<Record<string, unknown>>;
    const completion = db.prepare(`SELECT status, COUNT(*) c FROM lesson_progress GROUP BY status`).all() as Array<{ status: string; c: number }>;
    const answerAccuracy = db.prepare(`SELECT q.skill, COUNT(*) total, COALESCE(SUM(qa.correct),0) correct FROM question_attempts qa JOIN questions q ON q.id = qa.question_id GROUP BY q.skill`).all() as Array<{ skill: string; total: number; correct: number }>;
    const topErrors = db.prepare(`SELECT code, title_fa, SUM(count) total FROM error_patterns GROUP BY code ORDER BY total DESC LIMIT 8`).all() as Array<Record<string, unknown>>;
    const conversationScores = db.prepare(`SELECT scenario_id, COUNT(*) sessions, ROUND(AVG(score),1) avg_score FROM conversation_sessions WHERE status = 'completed' GROUP BY scenario_id ORDER BY sessions DESC`).all() as Array<Record<string, unknown>>;
    const retentionProxy = db.prepare(`SELECT COUNT(*) total, COALESCE(SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END),0) mastered FROM user_vocabulary`).get() as { total: number; mastered: number };
    const placementDist = db.prepare(`SELECT result_level, COUNT(*) c FROM placement_sessions WHERE status = 'completed' GROUP BY result_level`).all() as Array<{ result_level: string; c: number }>;

    return ok({
      days,
      chart: dayList.map((d) => ({ day: d, items: actMap.get(d)?.items || 0, users: actMap.get(d)?.users || 0, minutes: Math.round(actMap.get(d)?.minutes || 0), xp: actMap.get(d)?.xp || 0 })),
      skillAvg,
      kindSplit: kindSplit.map((k) => ({ kind: k.kind, items: k.items, minutes: Math.round(Number(k.minutes)), xp: k.xp })),
      completion,
      answerAccuracy: answerAccuracy.map((a) => ({ skill: a.skill, total: a.total, correct: a.correct, accuracy: a.total ? Math.round((a.correct / a.total) * 100) : 0 })),
      topErrors: topErrors.map((e) => ({ code: e.code, titleFa: e.title_fa, total: e.total })),
      conversationScores: conversationScores.map((c) => ({ scenarioId: c.scenario_id, sessions: c.sessions, avgScore: c.avg_score })),
      vocabRetention: { total: retentionProxy.total, mastered: retentionProxy.mastered, rate: retentionProxy.total ? Math.round((retentionProxy.mastered / retentionProxy.total) * 100) : 0 },
      placementDist: placementDist.map((p) => ({ level: p.result_level, count: p.c })),
      since: start,
    });
  },
  { roles: ['admin'] },
);
