import { getDb, todayStr } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { aiConfig } from '@/lib/ai/provider';

export const runtime = 'nodejs';

/** GET /api/admin/stats → platform overview */
export const GET = withAuth(async () => {
  const db = getDb();
  const one = <T>(sql: string, ...p: unknown[]) => db.prepare(sql).get(...p) as T;
  const days = Array.from({ length: 14 }, (_, i) => todayStr(new Date(Date.now() - (13 - i) * 86400000)));

  const totals = {
    users: one<{ c: number }>(`SELECT COUNT(*) c FROM users`).c,
    students: one<{ c: number }>(`SELECT COUNT(*) c FROM users WHERE role = 'student'`).c,
    teachers: one<{ c: number }>(`SELECT COUNT(*) c FROM users WHERE role = 'teacher'`).c,
    activeToday: one<{ c: number }>(`SELECT COUNT(DISTINCT user_id) c FROM activity_log WHERE day = ?`, days[days.length - 1]).c,
    lessons: one<{ c: number }>(`SELECT COUNT(*) c FROM lessons`).c,
    completedLessons: one<{ c: number }>(`SELECT COUNT(*) c FROM lesson_progress WHERE status = 'completed'`).c,
    vocabulary: one<{ c: number }>(`SELECT COUNT(*) c FROM vocabulary`).c,
    wordsLearned: one<{ c: number }>(`SELECT COUNT(*) c FROM user_vocabulary`).c,
    conversations: one<{ c: number }>(`SELECT COUNT(*) c FROM conversation_sessions WHERE status = 'completed'`).c,
    conversationsToday: one<{ c: number }>(`SELECT COUNT(*) c FROM conversation_sessions WHERE started_at >= ?`, `${days[days.length - 1]}T00:00:00`).c,
    tutorMessages: one<{ c: number }>(`SELECT COUNT(*) c FROM tutor_messages`).c,
    activePlans: one<{ c: number }>(`SELECT COUNT(*) c FROM users WHERE plan != 'free'`).c,
    avgScore: one<{ a: number }>(`SELECT COALESCE(ROUND(AVG(score),1),0) a FROM lesson_progress WHERE status = 'completed'`).a,
  };

  const signups = db
    .prepare(`SELECT substr(created_at,1,10) day, COUNT(*) c FROM users WHERE created_at >= ? GROUP BY day`)
    .all(`${days[0]}T00:00:00`) as Array<{ day: string; c: number }>;
  const signupMap = new Map(signups.map((s) => [s.day, s.c]));
  const active = db
    .prepare(`SELECT day, COUNT(DISTINCT user_id) c, COALESCE(SUM(minutes),0) m FROM activity_log WHERE day >= ? GROUP BY day`)
    .all(days[0]) as Array<{ day: string; c: number; m: number }>;
  const activeMap = new Map(active.map((a) => [a.day, a]));

  const levelDistribution = db.prepare(`SELECT level, COUNT(*) c FROM users WHERE role = 'student' GROUP BY level ORDER BY level`).all() as Array<{ level: string; c: number }>;
  const roleDistribution = db.prepare(`SELECT role, COUNT(*) c FROM users GROUP BY role`).all() as Array<{ role: string; c: number }>;
  const recentUsers = db
    .prepare(`SELECT id, name, email, role, level, plan, status, xp, streak, created_at FROM users ORDER BY created_at DESC LIMIT 6`)
    .all() as Array<Record<string, unknown>>;
  const topLearners = db
    .prepare(`SELECT id, name, level, xp, streak, avatar_color FROM users WHERE role = 'student' ORDER BY xp DESC LIMIT 5`)
    .all() as Array<Record<string, unknown>>;
  const courseProgress = db
    .prepare(
      `SELECT c.id, c.title_fa, COUNT(lp.lesson_id) completed FROM courses c
       LEFT JOIN lessons l ON l.course_id = c.id LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.status = 'completed'
       GROUP BY c.id ORDER BY c.sort_order`,
    )
    .all() as Array<{ id: string; title_fa: string; completed: number }>;

  return ok({
    totals,
    chart: days.map((d) => ({ day: d, signups: signupMap.get(d) || 0, active: activeMap.get(d)?.c || 0, minutes: Math.round(activeMap.get(d)?.m || 0) })),
    levelDistribution,
    roleDistribution,
    recentUsers,
    topLearners,
    courseProgress,
    // Never expose raw API keys here — only the resolved provider status.
    // (The detailed, still key-free view lives in GET /api/admin/ai.)
    ai: (() => {
      const cfg = aiConfig();
      return {
        provider: cfg.provider,
        configured: cfg.configured,
        model: cfg.provider === 'anthropic' ? cfg.anthropicModel : cfg.provider === 'local' ? 'lingua-rule-engine' : cfg.openaiModel,
      };
    })(),
  });
}, { roles: ['admin'] });
