import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { getDailyActivity, getSkillLevels, getUserStats, getReadiness } from '@/lib/learning/engine';
import { predictDifficulties } from '@/lib/learning/planner';
import { syncUserLevel } from '@/lib/learning/level';
import { SKILL_META } from '@/lib/utils';

export const runtime = 'nodejs';

/** GET /api/stats → full analytics for the learner's progress page */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days') || 30)));

  // Level follows proof: sync before computing so stats/level are consistent.
  const levelSync = syncUserLevel(db, user.id);
  const stats = getUserStats(db, user.id);
  const skills = getSkillLevels(db, user.id);
  const activity = getDailyActivity(db, user.id, days);
  const readiness = getReadiness(db, user.id);
  const predictions = predictDifficulties(db, user.id);

  const byKind = db
    .prepare(`SELECT kind, COUNT(*) c, COALESCE(SUM(minutes),0) minutes, COALESCE(SUM(xp),0) xp FROM activity_log WHERE user_id = ? GROUP BY kind`)
    .all(user.id) as Array<{ kind: string; c: number; minutes: number; xp: number }>;
  const kindLabels: Record<string, string> = {
    lesson: 'درس', vocab: 'واژگان', review: 'مرور', conversation: 'مکالمه', pronunciation: 'تلفظ', story: 'داستان', quiz: 'تمرین', placement: 'تعیین سطح', tutor: 'معلم هوشمند', grammar: 'گرامر', goal: 'هدف',
  };
  const skillHistory = db
    .prepare(
      `SELECT q.skill, COUNT(*) total, COALESCE(SUM(qa.correct),0) correct FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
       WHERE qa.user_id = ? GROUP BY q.skill`,
    )
    .all(user.id) as Array<{ skill: string; total: number; correct: number }>;
  const errorPatterns = db
    .prepare(`SELECT code, title_fa, count, explanation_fa, last_example, updated_at FROM error_patterns WHERE user_id = ? ORDER BY count DESC LIMIT 8`)
    .all(user.id) as Array<{ code: string; title_fa: string; count: number; explanation_fa: string; last_example: string | null; updated_at: string }>;
  const achievements = db
    .prepare(
      `SELECT a.id, a.title_fa, a.description_fa, a.icon, a.xp, ua.unlocked_at FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id WHERE ua.user_id = ? ORDER BY ua.unlocked_at DESC`,
    )
    .all(user.id) as Array<Record<string, unknown>>;
  const totalAchievements = (db.prepare(`SELECT COUNT(*) c FROM achievements`).get() as { c: number }).c;

  return ok({
    outcome: {
      vocabLearned: stats.vocabLearning + stats.vocabReview + stats.vocabMastered,
      vocabMastered: stats.vocabMastered,
      minutes: stats.totalMinutes,
      activeDays: stats.activeDays,
      lessonsCompleted: stats.lessonsCompleted,
    },
    stats,
    skills: skills.map((s) => ({ ...s, meta: SKILL_META[s.skill] || { fa: s.skill, icon: 'circle', color: '#4562f0' } })),
    activity,
    readiness,
    levelAssessment: levelSync.assessment,
    predictions,
    byKind: byKind.map((b) => ({ ...b, labelFa: kindLabels[b.kind] || b.kind })),
    skillAccuracy: skillHistory.map((s) => ({ skill: s.skill, total: s.total, correct: s.correct, accuracy: s.total ? Math.round((s.correct / s.total) * 100) : 0 })),
    errorPatterns: errorPatterns.map((e) => ({ code: e.code, titleFa: e.title_fa, count: e.count, explanationFa: e.explanation_fa, lastExample: e.last_example, updatedAt: e.updated_at })),
    achievements: { unlocked: achievements, total: totalAchievements },
  });
});
