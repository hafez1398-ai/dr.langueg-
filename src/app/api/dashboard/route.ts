import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { getSkillLevels, getUserStats, getDailyActivity, getReadiness } from '@/lib/learning/engine';
import { buildDailyPlan, detectLearningDip, nextBestExercise, predictDifficulties, levelProgressPercent } from '@/lib/learning/planner';
import { syncUserLevel } from '@/lib/learning/level';
import { CEFR_META, type Cefr } from '@/lib/utils';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  // Level follows proof: sync before reading so the dashboard is always honest.
  const levelSync = syncUserLevel(db, user.id);
  const row = db.prepare(`SELECT id, name, level, xp, streak, longest_streak, daily_goal_minutes, plan FROM users WHERE id = ?`).get(user.id) as
    | { id: number; name: string; level: string; xp: number; streak: number; longest_streak: number; daily_goal_minutes: number; plan: string }
    | undefined;
  if (!row) return ok(null);

  const plan = buildDailyPlan(db, user.id);
  const doneRow = db.prepare(`SELECT completed_json FROM daily_plans WHERE user_id = ? AND day = ?`).get(user.id, plan.day) as { completed_json: string } | undefined;
  let completed: string[] = [];
  try {
    completed = JSON.parse(doneRow?.completed_json || '[]');
  } catch {
    completed = [];
  }

  const stats = getUserStats(db, user.id);
  const skills = getSkillLevels(db, user.id);
  const readiness = getReadiness(db, user.id);
  const activity = getDailyActivity(db, user.id, 14);
  const dip = detectLearningDip(db, user.id);
  const predictions = predictDifficulties(db, user.id).slice(0, 3);
  const next = nextBestExercise(db, user.id, row.level);
  const progressPercent = levelProgressPercent(db, user.id, row.level);

  // today's minutes
  const todayMinutes = (db.prepare(`SELECT COALESCE(SUM(minutes),0) m FROM activity_log WHERE user_id = ? AND day = ?`).get(user.id, plan.day) as { m: number }).m;
  const recentAchievements = db
    .prepare(
      `SELECT a.id, a.title_fa, a.description_fa, a.icon, a.xp, ua.unlocked_at
       FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id
       WHERE ua.user_id = ? ORDER BY ua.unlocked_at DESC LIMIT 4`,
    )
    .all(user.id) as Array<Record<string, unknown>>;
  const totalAchievements = (db.prepare(`SELECT COUNT(*) c FROM achievements`).get() as { c: number }).c;
  const unlockedCount = (db.prepare(`SELECT COUNT(*) c FROM user_achievements WHERE user_id = ?`).get(user.id) as { c: number }).c;
  const overdue = db
    .prepare(`SELECT COUNT(*) c FROM daily_plans WHERE user_id = ? AND day < ?`)
    .get(user.id, plan.day) as { c: number };
  const dueReviews = stats.vocabDue;

  return ok({
    user: row,
    levelMeta: CEFR_META[row.level as Cefr] || CEFR_META.A1,
    progressPercent,
    levelAssessment: levelSync.assessment,
    readiness,
    skills,
    stats,
    plan: { ...plan, completed },
    todayMinutes: Math.round(todayMinutes),
    dailyGoalProgress: Math.min(100, Math.round((todayMinutes / Math.max(1, row.daily_goal_minutes)) * 100)),
    activity,
    dip,
    predictions,
    next,
    achievements: { unlocked: unlockedCount, total: totalAchievements, recent: recentAchievements },
    dueReviews,
    overduePlans: overdue.c,
  });
});
