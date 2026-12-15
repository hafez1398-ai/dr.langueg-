import type { DB } from '@/lib/db';
import { todayStr } from '@/lib/db';
import { clamp } from '@/lib/utils';
import { updateMastery, scoreToLevel, evaluateReadiness, type SkillLevelRow, type ReadinessReport } from './mastery';
import { SKILLS } from '@/lib/utils';

/**
 * Learning Engine
 * ───────────────
 * Owns every state mutation that describes "how well is this learner doing":
 * skill mastery, XP, streaks, activity history, achievements and notifications.
 * All API routes go through these functions so the rules stay consistent.
 */

export interface ActivityInput {
  kind: 'lesson' | 'vocab' | 'review' | 'conversation' | 'pronunciation' | 'story' | 'quiz' | 'placement' | 'tutor' | 'goal' | 'grammar';
  refId?: string | null;
  labelFa: string;
  xp: number;
  minutes: number;
  score?: number | null;
}

export interface ActivityResult {
  xpAwarded: number;
  totalXp: number;
  streak: number;
  longestStreak: number;
  newAchievements: Array<{ id: string; titleFa: string; descriptionFa: string; icon: string; xp: number }>;
  leveledUp: boolean;
}

/** Ensure the six skill rows exist for a user. */
export function ensureSkillRows(db: DB, userId: number): void {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO user_skill_levels (user_id, skill, score, level, updated_at) VALUES (?, ?, 0, 'A1', ?)`,
  );
  const now = new Date().toISOString();
  for (const s of SKILLS) insert.run(userId, s, now);
}

export function getSkillLevels(db: DB, userId: number): SkillLevelRow[] {
  ensureSkillRows(db, userId);
  const rows = db
    .prepare(`SELECT skill, score, level FROM user_skill_levels WHERE user_id = ?`)
    .all(userId) as SkillLevelRow[];
  // return in canonical order
  const order = new Map<string, number>(SKILLS.map((s, i) => [s, i]));
  return rows.sort((a, b) => (order.get(a.skill) ?? 99) - (order.get(b.skill) ?? 99));
}

/**
 * Apply new evidence for a skill. `observation` is 0..100 (e.g. 100 for a fully
 * correct lesson, 50 for a mixed quiz). `weight` defaults to 0.25 so a single
 * exercise never dominates history.
 */
export function recordSkillEvidence(db: DB, userId: number, skill: string, observation: number, weight = 0.25): number {
  ensureSkillRows(db, userId);
  const row = db
    .prepare(`SELECT score FROM user_skill_levels WHERE user_id = ? AND skill = ?`)
    .get(userId, skill) as { score: number } | undefined;
  const current = row?.score ?? 0;
  const next = updateMastery(current, observation, weight);
  const level = scoreToLevel(next);
  db.prepare(
    `UPDATE user_skill_levels SET score = ?, level = ?, updated_at = ? WHERE user_id = ? AND skill = ?`,
  ).run(next, level, new Date().toISOString(), userId, skill);
  return next;
}

/** Recalculate the learner's overall level from skill mastery (never lower than placement). */
export function recalculateUserLevel(db: DB, userId: number): { level: string; changed: boolean } {
  const user = db.prepare(`SELECT level, placement_level FROM users WHERE id = ?`).get(userId) as
    | { level: string; placement_level: string | null }
    | undefined;
  if (!user) return { level: 'A1', changed: false };
  const levels = getSkillLevels(db, userId);
  const avg = levels.reduce((s, l) => s + l.score, 0) / Math.max(1, levels.length);
  let derived: string = scoreToLevel(avg);
  // never drop below the level measured by the placement test
  const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  if (user.placement_level && order.indexOf(derived) < order.indexOf(user.placement_level)) {
    derived = user.placement_level;
  }
  if (derived !== user.level) {
    db.prepare(`UPDATE users SET level = ?, updated_at = ? WHERE id = ?`).run(derived, new Date().toISOString(), userId);
    return { level: derived, changed: true };
  }
  return { level: derived, changed: false };
}

export function getReadiness(db: DB, userId: number): ReadinessReport {
  const user = db.prepare(`SELECT level FROM users WHERE id = ?`).get(userId) as { level: string } | undefined;
  return evaluateReadiness(getSkillLevels(db, userId), user?.level || 'A1');
}

function computeStreak(
  lastActiveDate: string | null,
  currentStreak: number,
  longest: number,
  today: string,
): { streak: number; longest: number } {
  if (lastActiveDate === today) return { streak: currentStreak, longest };
  const yesterday = todayStr(new Date(Date.now() - 24 * 3600 * 1000));
  if (lastActiveDate === yesterday) {
    const streak = currentStreak + 1;
    return { streak, longest: Math.max(longest, streak) };
  }
  return { streak: 1, longest: Math.max(longest, 1) };
}

/** Log a completed learning activity: XP, streak, achievements, notifications. */
export function logActivity(db: DB, userId: number, input: ActivityInput): ActivityResult {
  const now = new Date();
  const day = todayStr(now);
  const xp = Math.max(0, Math.round(input.xp));

  const user = db
    .prepare(`SELECT xp, streak, longest_streak, last_active_date FROM users WHERE id = ?`)
    .get(userId) as { xp: number; streak: number; longest_streak: number; last_active_date: string | null } | undefined;
  if (!user) {
    return { xpAwarded: 0, totalXp: 0, streak: 0, longestStreak: 0, newAchievements: [], leveledUp: false };
  }

  const hadActivityToday = user.last_active_date === day;
  const { streak, longest } = computeStreak(user.last_active_date, user.streak, user.longest_streak, day);

  // Daily streak bonus: first activity of the day earns a small bonus (capped)
  const bonus = !hadActivityToday ? Math.min(10, streak * 2) : 0;
  const xpAwarded = xp + bonus;
  const totalXp = user.xp + xpAwarded;

  db.prepare(
    `INSERT INTO activity_log (user_id, kind, ref_id, label_fa, xp, minutes, score, day, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(userId, input.kind, input.refId ?? null, input.labelFa, xpAwarded, input.minutes, input.score ?? null, day, now.toISOString());

  db.prepare(
    `UPDATE users SET xp = ?, streak = ?, longest_streak = ?, last_active_date = ?, updated_at = ? WHERE id = ?`,
  ).run(totalXp, streak, longest, day, now.toISOString(), userId);

  const newAchievements = evaluateAchievements(db, userId);
  const leveledUp = maybeLevelUpNotification(db, userId);
  return { xpAwarded, totalXp, streak, longestStreak: longest, newAchievements, leveledUp };
}

/** Evaluate achievement conditions against current stats. */
export function evaluateAchievements(db: DB, userId: number): ActivityResult['newAchievements'] {
  const defs = db.prepare(`SELECT * FROM achievements ORDER BY sort_order`).all() as Array<{
    id: string; title_fa: string; description_fa: string; icon: string; xp: number;
    condition_kind: string; condition_value: number;
  }>;
  const owned = new Set(
    (db.prepare(`SELECT achievement_id FROM user_achievements WHERE user_id = ?`).all(userId) as Array<{ achievement_id: string }>).map((r) => r.achievement_id),
  );
  const stats = getUserStats(db, userId);
  const unlocked: ActivityResult['newAchievements'] = [];

  for (const def of defs) {
    if (owned.has(def.id)) continue;
    let value = 0;
    switch (def.condition_kind) {
      case 'lessons_completed': value = stats.lessonsCompleted; break;
      case 'vocab_learned': value = stats.vocabLearning + stats.vocabReview + stats.vocabMastered; break;
      case 'vocab_mastered': value = stats.vocabMastered; break;
      case 'streak_days': value = stats.streak; break;
      case 'conversations': value = stats.conversations; break;
      case 'pronunciation': value = stats.pronunciationAttempts; break;
      case 'stories': value = stats.storiesCompleted; break;
      case 'xp_total': value = stats.xp; break;
      case 'placement_done': value = stats.placementDone ? 1 : 0; break;
      case 'grammar_topics': value = stats.grammarPracticed; break;
      case 'accuracy': value = stats.accuracy; break;
      default: value = 0;
    }
    if (value >= def.condition_value) {
      db.prepare(`INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)`).run(
        userId, def.id, new Date().toISOString(),
      );
      if (def.xp > 0) {
        db.prepare(`UPDATE users SET xp = xp + ? WHERE id = ?`).run(def.xp, userId);
      }
      db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'achievement')`).run(
        userId, `نشان جدید: ${def.title_fa}`, `${def.description_fa} (+${def.xp} XP)`,
      );
      unlocked.push({ id: def.id, titleFa: def.title_fa, descriptionFa: def.description_fa, icon: def.icon, xp: def.xp });
    }
  }
  return unlocked;
}

function maybeLevelUpNotification(db: DB, userId: number): boolean {
  const user = db.prepare(`SELECT level FROM users WHERE id = ?`).get(userId) as { level: string } | undefined;
  if (!user) return false;
  const { level, changed } = recalculateUserLevel(db, userId);
  if (changed) {
    db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'level')`).run(
      userId, `به سطح ${level} رسیدی! 🎉`, 'تسلط تو در مهارت‌ها رشد کرده است. مسیرهای جدید باز شدند.',
    );
    return true;
  }
  return false;
}

export interface UserStats {
  xp: number;
  streak: number;
  longestStreak: number;
  lessonsCompleted: number;
  lessonsStarted: number;
  vocabLearning: number;
  vocabReview: number;
  vocabMastered: number;
  vocabDue: number;
  conversations: number;
  pronunciationAttempts: number;
  storiesCompleted: number;
  placementDone: boolean;
  grammarPracticed: number;
  accuracy: number;
  totalMinutes: number;
  activeDays: number;
}

export function getUserStats(db: DB, userId: number): UserStats {
  const user = db.prepare(`SELECT xp, streak, longest_streak FROM users WHERE id = ?`).get(userId) as
    | { xp: number; streak: number; longest_streak: number }
    | undefined;
  const one = <T>(sql: string, ...params: unknown[]): T => db.prepare(sql).get(...params) as T;

  const lessonsCompleted = one<{ c: number }>(`SELECT COUNT(*) c FROM lesson_progress WHERE user_id = ? AND status = 'completed'`, userId).c;
  const lessonsStarted = one<{ c: number }>(`SELECT COUNT(*) c FROM lesson_progress WHERE user_id = ?`, userId).c;
  const vc = one<{ learning: number; review: number; mastered: number }>(
    `SELECT
       SUM(CASE WHEN status = 'learning' THEN 1 ELSE 0 END) learning,
       SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) review,
       SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END) mastered
     FROM user_vocabulary WHERE user_id = ?`, userId);
  const vocabDue = one<{ c: number }>(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND due_at <= ?`, userId, new Date().toISOString()).c;
  const conversations = one<{ c: number }>(`SELECT COUNT(*) c FROM conversation_sessions WHERE user_id = ? AND status = 'completed'`, userId).c;
  const pronunciationAttempts = one<{ c: number }>(`SELECT COUNT(*) c FROM pronunciation_attempts WHERE user_id = ?`, userId).c;
  const storiesCompleted = one<{ c: number }>(`SELECT COUNT(*) c FROM story_progress WHERE user_id = ? AND status = 'completed'`, userId).c;
  const placementDone = one<{ c: number }>(`SELECT COUNT(*) c FROM placement_sessions WHERE user_id = ? AND status = 'completed'`, userId).c > 0;
  const grammarPracticed = one<{ c: number }>(`SELECT COUNT(*) c FROM user_grammar WHERE user_id = ? AND attempts > 0`, userId).c;
  const qa = one<{ total: number; correct: number }>(`SELECT COUNT(*) total, COALESCE(SUM(correct),0) correct FROM question_attempts WHERE user_id = ?`, userId);
  const totalMinutes = one<{ m: number }>(`SELECT COALESCE(SUM(minutes),0) m FROM activity_log WHERE user_id = ?`, userId).m;
  const activeDays = one<{ c: number }>(`SELECT COUNT(DISTINCT day) c FROM activity_log WHERE user_id = ?`, userId).c;

  return {
    xp: user?.xp ?? 0,
    streak: user?.streak ?? 0,
    longestStreak: user?.longest_streak ?? 0,
    lessonsCompleted,
    lessonsStarted,
    vocabLearning: vc.learning ?? 0,
    vocabReview: vc.review ?? 0,
    vocabMastered: vc.mastered ?? 0,
    vocabDue,
    conversations,
    pronunciationAttempts,
    storiesCompleted,
    placementDone,
    grammarPracticed,
    accuracy: qa.total ? Math.round((qa.correct / qa.total) * 100) : 0,
    totalMinutes: Math.round(totalMinutes),
    activeDays,
  };
}

/** Recent activity for charts: minutes, xp, items per day for last N days. */
export function getDailyActivity(db: DB, userId: number, days = 14): Array<{ day: string; minutes: number; xp: number; items: number }> {
  const start = todayStr(new Date(Date.now() - (days - 1) * 24 * 3600 * 1000));
  const rows = db
    .prepare(
      `SELECT day, COALESCE(SUM(minutes),0) minutes, COALESCE(SUM(xp),0) xp, COUNT(*) items
       FROM activity_log WHERE user_id = ? AND day >= ? GROUP BY day`,
    )
    .all(userId, start) as Array<{ day: string; minutes: number; xp: number; items: number }>;
  const map = new Map(rows.map((r) => [r.day, r]));
  const out: Array<{ day: string; minutes: number; xp: number; items: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = todayStr(new Date(Date.now() - i * 24 * 3600 * 1000));
    const r = map.get(d);
    out.push({ day: d, minutes: r ? Math.round(r.minutes * 10) / 10 : 0, xp: r?.xp ?? 0, items: r?.items ?? 0 });
  }
  return out;
}

export function addNotification(db: DB, userId: number, titleFa: string, bodyFa: string, kind = 'system'): void {
  try {
    db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, ?)`).run(userId, titleFa, bodyFa, kind);
  } catch {
    /* ignore */
  }
}

export function addXp(db: DB, userId: number, xp: number): void {
  db.prepare(`UPDATE users SET xp = xp + ? WHERE id = ?`).run(Math.max(0, Math.round(xp)), userId);
}

export function clampScore(n: number): number {
  return clamp(Math.round(n), 0, 100);
}
