import { safeJson, type DB } from '@/lib/db';
import { CEFR_LEVELS, SKILLS, levelIndex, nextLevel as nextCefr, type Cefr } from '@/lib/utils';
import { evaluateReadiness, scoreToLevel, READINESS_THRESHOLDS } from './mastery';

/**
 * Proof-based level engine
 * ────────────────────────
 * A CEFR level is only earned through *demonstrated* work, never from a single
 * lucky action:
 *
 *  1. **Skill mastery** — every core skill (vocab, grammar, listening, speaking,
 *     reading, pronunciation) must be at/above its readiness threshold.
 *  2. **Evidence volume** — enough real graded practice (quiz answers, vocabulary
 *     reviews, pronunciation attempts, conversation turns, finished lessons and
 *     stories) to rule out flukes.
 *  3. **Consistency** — practice spread over several active days.
 *  4. **Current-level curriculum** — a fair share of the lessons at the current
 *     level completed.
 *  5. **Recent accuracy** — recent graded answers must be mostly correct.
 *
 * Skills also decay when they are not exercised for a long time (half-life
 * {@link SKILL_DECAY_HALF_LIFE_DAYS}), so an idle learner's level can fall back
 * toward the baseline measured by the placement test.
 *
 * The placement test result is the *floor* (`placement_level`): it calibrated
 * the starting point, and promotion above it always requires proof.
 */

export type LevelDirection = 'up' | 'down' | 'same';

export interface PromotionRule {
  /** Minimum evidence points collected through real practice. */
  minPoints: number;
  /** Minimum number of distinct active days. */
  minDays: number;
  /** Minimum recent quiz accuracy (percent). */
  minAccuracy: number;
  /** Minimum number of recent graded answers before accuracy is judged. */
  minAccuracySample: number;
}

/** Requirements that must ALL be met to move from a level to the next one. */
export const PROMOTION_RULES: Record<Cefr, PromotionRule | null> = {
  A1: { minPoints: 100, minDays: 5, minAccuracy: 60, minAccuracySample: 10 },
  A2: { minPoints: 180, minDays: 8, minAccuracy: 65, minAccuracySample: 10 },
  B1: { minPoints: 300, minDays: 12, minAccuracy: 70, minAccuracySample: 14 },
  B2: { minPoints: 420, minDays: 16, minAccuracy: 72, minAccuracySample: 16 },
  C1: { minPoints: 560, minDays: 20, minAccuracy: 75, minAccuracySample: 20 },
  C2: null,
};

/** Half-life (days) of an unexercised skill's mastery score. */
export const SKILL_DECAY_HALF_LIFE_DAYS = 90;

/** Level a "start from zero" reset lands on. */
export const RESET_TARGET_LEVEL: Cefr = 'A1';

/** Points awarded per finished evidence unit (kept explicit for transparency). */
export const EVIDENCE_WEIGHTS = {
  questionAttempt: 1,
  vocabReview: 1,
  pronunciationAttempt: 1,
  conversationTurn: 2,
  lessonCompleted: 10,
  storyCompleted: 4,
} as const;

export interface LevelRequirement {
  id: 'skills' | 'evidence' | 'days' | 'lessons' | 'accuracy';
  labelFa: string;
  met: boolean;
  have: number;
  need: number;
  unitFa: string;
}

export interface LevelEvidence {
  points: number;
  questionAttempts: number;
  vocabReviews: number;
  pronunciationAttempts: number;
  conversationTurns: number;
  lessonsCompleted: number;
  storiesCompleted: number;
  activeDays: number;
  recentAccuracy: number;
  accuracySample: number;
  daysSinceLastActivity: number | null;
}

export interface LevelSkillView {
  skill: string;
  raw: number;
  effective: number;
  lastEvidenceAt: string | null;
}

export interface LevelAssessment {
  currentLevel: Cefr;
  /** Starting floor measured by the placement test (A1 when never taken). */
  baselineLevel: Cefr;
  /** Level justified by actual proof right now. */
  proposedLevel: Cefr;
  /** When the learner asked for a clean "start from zero" reset (ISO), else null. */
  resetAt: string | null;
  direction: LevelDirection;
  nextLevel: Cefr | null;
  readyForNext: boolean;
  overall: number;
  evidence: LevelEvidence;
  skills: LevelSkillView[];
  /** Requirements to move from the current level to `nextLevel`. */
  requirements: LevelRequirement[];
  /** Skills below their readiness threshold (based on effective scores). */
  gaps: Array<{ skill: string; score: number; required: number; gap: number }>;
  skillsOkCount: number;
  skillsTotal: number;
}

const CORE_SKILLS: readonly string[] = SKILLS;

function asCefr(level: string | null | undefined): Cefr {
  return (CEFR_LEVELS as readonly string[]).includes(String(level)) ? (String(level) as Cefr) : 'A1';
}

function latestIso(...values: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestTime = -Infinity;
  for (const v of values) {
    if (!v) continue;
    const t = new Date(v).getTime();
    if (Number.isFinite(t) && t > bestTime) {
      bestTime = t;
      best = v;
    }
  }
  return best;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * "Start from zero" reset record
 * ──────────────────────────────
 * When a learner resets their level, the moment of the reset is stored in
 * `profiles.settings_json.levelReset` together with the vocabulary review
 * counter total at that instant (vocabulary review counts live as cumulative
 * counters on each card, so the snapshot lets us count only *new* reviews).
 *
 * Every proof query then ignores older evidence: only work done AFTER the
 * reset counts toward levels again — the learner truly starts again at A1.
 * Historical rows (activity log, XP, badges, old lesson/practice rows) are kept
 * untouched, they simply stop being evidence for the level.
 */
export interface LevelResetInfo {
  at: string;
  vocabReviewBase: number;
}

export function getLevelReset(db: DB, userId: number): LevelResetInfo | null {
  const row = db.prepare(`SELECT settings_json FROM profiles WHERE user_id = ?`).get(userId) as
    | { settings_json: string | null }
    | undefined;
  if (!row) return null;
  const settings = safeJson<{ levelReset?: Partial<LevelResetInfo> }>(String(row.settings_json || '{}'), {});
  const lr = settings?.levelReset;
  if (!lr || typeof lr.at !== 'string' || !Number.isFinite(new Date(lr.at).getTime())) return null;
  return { at: lr.at, vocabReviewBase: Number.isFinite(Number(lr.vocabReviewBase)) ? Number(lr.vocabReviewBase) : 0 };
}

/** Raw mastery scores for the six core skills (missing rows count as 0). */
function readSkills(db: DB, userId: number): Map<string, number> {
  const rows = db.prepare(`SELECT skill, score FROM user_skill_levels WHERE user_id = ?`).all(userId) as Array<{ skill: string; score: number }>;
  const map = new Map<string, number>();
  for (const s of CORE_SKILLS) map.set(s, 0);
  for (const r of rows) if (map.has(r.skill)) map.set(r.skill, num(r.score));
  return map;
}

/**
 * Timestamp of the last piece of evidence recorded for each skill. When a
 * "start from zero" reset exists, only evidence from *after* the reset counts.
 */
function lastEvidenceBySkill(db: DB, userId: number, since: string | null): Record<string, string | null> {
  const one = (sql: string, ...params: unknown[]): string | null => {
    const row = db.prepare(sql).get(...params) as { t: string | null } | undefined;
    return row?.t ?? null;
  };
  const after = (col: string): { sql: string; params: unknown[] } =>
    since ? { sql: ` AND ${col} >= ?`, params: [since] } : { sql: '', params: [] };
  const qBySkill = (skill: string) => {
    const a = after('qa.created_at');
    return one(
      `SELECT MAX(qa.created_at) t FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
       WHERE qa.user_id = ? AND q.skill = ?${a.sql}`,
      userId, skill, ...a.params,
    );
  };
  const lessonAfter = after('lp.completed_at');
  const lessonLatest = one(
    `SELECT MAX(lp.completed_at) t FROM lesson_progress lp WHERE lp.user_id = ? AND lp.status = 'completed'${lessonAfter.sql}`,
    userId, ...lessonAfter.params,
  );
  const vocabAfter = after('last_reviewed_at');
  const grammarAfter = after('last_practiced_at');
  const convAfter = after('ended_at');
  const pronAfter = after('created_at');
  const storyAfter = after('completed_at');
  return {
    vocab: latestIso(
      one(`SELECT MAX(last_reviewed_at) t FROM user_vocabulary WHERE user_id = ?${vocabAfter.sql}`, userId, ...vocabAfter.params),
      qBySkill('vocab'),
    ),
    grammar: latestIso(
      one(`SELECT MAX(last_practiced_at) t FROM user_grammar WHERE user_id = ?${grammarAfter.sql}`, userId, ...grammarAfter.params),
      qBySkill('grammar'),
    ),
    listening: latestIso(qBySkill('listening'), lessonLatest),
    speaking: latestIso(
      one(`SELECT MAX(ended_at) t FROM conversation_sessions WHERE user_id = ?${convAfter.sql}`, userId, ...convAfter.params),
      one(`SELECT MAX(created_at) t FROM pronunciation_attempts WHERE user_id = ?${pronAfter.sql}`, userId, ...pronAfter.params),
    ),
    reading: latestIso(
      one(`SELECT MAX(completed_at) t FROM story_progress WHERE user_id = ?${storyAfter.sql}`, userId, ...storyAfter.params),
      qBySkill('reading'),
    ),
    pronunciation: one(`SELECT MAX(created_at) t FROM pronunciation_attempts WHERE user_id = ?${pronAfter.sql}`, userId, ...pronAfter.params),
  };
}

/** Apply time decay to a mastery score based on when it was last exercised. */
export function decaySkillScore(score: number, lastEvidenceAt: string | null, nowMs: number = Date.now()): number {
  if (!score || !lastEvidenceAt) return score;
  const t = new Date(lastEvidenceAt).getTime();
  if (!Number.isFinite(t)) return score;
  const days = Math.max(0, (nowMs - t) / 86_400_000);
  if (days < 1) return score;
  const factor = Math.pow(0.5, days / SKILL_DECAY_HALF_LIFE_DAYS);
  return Math.round(score * factor * 10) / 10;
}

interface LessonsInfo {
  totals: Map<string, number>;
  completed: Map<string, number>;
}

function readLessons(db: DB, userId: number, since: string | null = null): LessonsInfo {
  const totals = new Map<string, number>();
  const completed = new Map<string, number>();
  const totalRows = db.prepare(`SELECT cefr, COUNT(*) c FROM lessons WHERE is_published = 1 GROUP BY cefr`).all() as Array<{ cefr: string; c: number }>;
  for (const r of totalRows) totals.set(r.cefr, num(r.c));
  const doneRows = db
    .prepare(
      `SELECT l.cefr, COUNT(*) c FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
       WHERE lp.user_id = ? AND lp.status = 'completed' AND l.is_published = 1${since ? ' AND lp.completed_at >= ?' : ''} GROUP BY l.cefr`,
    )
    .all(...(since ? [userId, since] : [userId])) as Array<{ cefr: string; c: number }>;
  for (const r of doneRows) completed.set(r.cefr, num(r.c));
  return { totals, completed };
}

/** Number of lessons at a level a learner should finish before moving on. */
export function lessonsRequiredFor(totalAtLevel: number): number {
  if (totalAtLevel <= 0) return 0;
  return Math.min(6, Math.max(2, Math.ceil(totalAtLevel * 0.4)));
}

export function collectEvidence(db: DB, userId: number, reset: LevelResetInfo | null = null): LevelEvidence {
  const one = <T>(sql: string, ...params: unknown[]): T => db.prepare(sql).get(...params) as T;
  const since = reset?.at ?? null;
  const after = (col: string): { sql: string; params: unknown[] } =>
    since ? { sql: ` AND ${col} >= ?`, params: [since] } : { sql: '', params: [] };
  const qaAfter = after('created_at');
  const qAttempts = num(
    one<{ c: number }>(
      `SELECT COUNT(*) c FROM question_attempts WHERE user_id = ? AND context != 'placement'${qaAfter.sql}`,
      userId, ...qaAfter.params,
    ).c,
  );
  // Vocabulary review counts are cumulative on each card: subtract the snapshot
  // taken at reset time so only reviews done *after* the reset count.
  const vocabTotal = num(one<{ c: number }>(`SELECT COALESCE(SUM(correct_count + wrong_count), 0) c FROM user_vocabulary WHERE user_id = ?`, userId).c);
  const vocabReviews = reset ? Math.max(0, vocabTotal - reset.vocabReviewBase) : vocabTotal;
  const pronAfter = after('created_at');
  const pronAttempts = num(
    one<{ c: number }>(`SELECT COUNT(*) c FROM pronunciation_attempts WHERE user_id = ?${pronAfter.sql}`, userId, ...pronAfter.params).c,
  );
  const convAfter = after('cm.created_at');
  const convTurns = num(
    one<{ c: number }>(
      `SELECT COUNT(*) c FROM conversation_messages cm JOIN conversation_sessions cs ON cs.id = cm.session_id
       WHERE cs.user_id = ? AND cm.role = 'user'${convAfter.sql}`,
      userId, ...convAfter.params,
    ).c,
  );
  const lessonAfter = after('completed_at');
  const lessonsCompleted = num(
    one<{ c: number }>(
      `SELECT COUNT(*) c FROM lesson_progress WHERE user_id = ? AND status = 'completed'${lessonAfter.sql}`,
      userId, ...lessonAfter.params,
    ).c,
  );
  const storyAfter = after('completed_at');
  const storiesCompleted = num(
    one<{ c: number }>(
      `SELECT COUNT(*) c FROM story_progress WHERE user_id = ? AND status = 'completed'${storyAfter.sql}`,
      userId, ...storyAfter.params,
    ).c,
  );
  const actAfter = after('created_at');
  const activeDays = num(
    one<{ c: number }>(`SELECT COUNT(DISTINCT day) c FROM activity_log WHERE user_id = ?${actAfter.sql}`, userId, ...actAfter.params).c,
  );
  const lastActivity = one<{ t: string | null }>(
    `SELECT MAX(created_at) t FROM activity_log WHERE user_id = ?${actAfter.sql}`,
    userId, ...actAfter.params,
  ).t;
  const recentRows = db
    .prepare(
      `SELECT correct FROM question_attempts WHERE user_id = ? AND context != 'placement'${qaAfter.sql} ORDER BY id DESC LIMIT 40`,
    )
    .all(userId, ...qaAfter.params) as Array<{ correct: number }>;
  const sample = recentRows.length;
  const correctRecent = recentRows.reduce((s, r) => s + (num(r.correct) ? 1 : 0), 0);
  const recentAccuracy = sample ? Math.round((correctRecent / sample) * 100) : 0;
  const daysSinceLastActivity = lastActivity ? Math.max(0, Math.round((Date.now() - new Date(lastActivity).getTime()) / 86_400_000)) : null;

  const points =
    qAttempts * EVIDENCE_WEIGHTS.questionAttempt +
    vocabReviews * EVIDENCE_WEIGHTS.vocabReview +
    pronAttempts * EVIDENCE_WEIGHTS.pronunciationAttempt +
    convTurns * EVIDENCE_WEIGHTS.conversationTurn +
    lessonsCompleted * EVIDENCE_WEIGHTS.lessonCompleted +
    storiesCompleted * EVIDENCE_WEIGHTS.storyCompleted;

  return {
    points,
    questionAttempts: qAttempts,
    vocabReviews,
    pronunciationAttempts: pronAttempts,
    conversationTurns: convTurns,
    lessonsCompleted,
    storiesCompleted,
    activeDays,
    recentAccuracy,
    accuracySample: sample,
    daysSinceLastActivity,
  };
}

function meetsPromotionProof(
  level: Cefr,
  skillsOk: boolean,
  evidence: LevelEvidence,
  lessons: LessonsInfo,
): boolean {
  const rule = PROMOTION_RULES[level];
  if (!rule) return false;
  if (!skillsOk) return false;
  if (evidence.points < rule.minPoints) return false;
  if (evidence.activeDays < rule.minDays) return false;
  if (evidence.accuracySample < rule.minAccuracySample) return false;
  if (evidence.recentAccuracy < rule.minAccuracy) return false;
  const need = lessonsRequiredFor(lessons.totals.get(level) ?? 0);
  if (need > 0 && (lessons.completed.get(level) ?? 0) < need) return false;
  return true;
}

function buildRequirements(
  level: Cefr,
  skillsOk: boolean,
  skillsOkCount: number,
  evidence: LevelEvidence,
  lessons: LessonsInfo,
): LevelRequirement[] {
  const rule = PROMOTION_RULES[level];
  if (!rule) return [];
  const totalAtLevel = lessons.totals.get(level) ?? 0;
  const needLessons = lessonsRequiredFor(totalAtLevel);
  const haveLessons = lessons.completed.get(level) ?? 0;
  return [
    {
      id: 'skills',
      labelFa: 'تسلط بر همهٔ مهارت‌ها',
      met: skillsOk,
      have: skillsOkCount,
      need: CORE_SKILLS.length,
      unitFa: 'مهارت',
    },
    {
      id: 'evidence',
      labelFa: 'شواهد تمرین واقعی',
      met: evidence.points >= rule.minPoints,
      have: Math.round(evidence.points),
      need: rule.minPoints,
      unitFa: 'امتیاز',
    },
    {
      id: 'days',
      labelFa: 'روزهای فعال',
      met: evidence.activeDays >= rule.minDays,
      have: evidence.activeDays,
      need: rule.minDays,
      unitFa: 'روز',
    },
    {
      id: 'lessons',
      labelFa: 'درس‌های سطح فعلی',
      met: needLessons === 0 ? true : haveLessons >= needLessons,
      have: haveLessons,
      need: needLessons,
      unitFa: 'درس',
    },
    {
      id: 'accuracy',
      labelFa: 'دقت پاسخ‌های اخیر',
      met: evidence.accuracySample >= rule.minAccuracySample && evidence.recentAccuracy >= rule.minAccuracy,
      have: evidence.recentAccuracy,
      need: rule.minAccuracy,
      unitFa: '٪',
    },
  ];
}

/**
 * Read-only assessment: where the learner is, where proof says they should be,
 * and what is still missing for the next level.
 */
export function assessLevel(db: DB, userId: number): LevelAssessment {
  const user = db.prepare(`SELECT level, placement_level FROM users WHERE id = ?`).get(userId) as
    | { level: string; placement_level: string | null }
    | undefined;
  const currentLevel = asCefr(user?.level);
  const reset = getLevelReset(db, userId);
  // The placement result is the floor. A "start from zero" reset rewrites the
  // placement floor together with the level, so the baseline stays truthful.
  const baselineLevel = asCefr(user?.placement_level ?? 'A1');

  const rawSkills = readSkills(db, userId);
  const lastBySkill = lastEvidenceBySkill(db, userId, reset?.at ?? null);
  const nowMs = Date.now();

  const skillViews: LevelSkillView[] = CORE_SKILLS.map((skill) => {
    const raw = rawSkills.get(skill) ?? 0;
    const lastEvidenceAt = lastBySkill[skill] ?? null;
    // After a reset the raw scores were zeroed with it, so any mastery visible
    // now was earned from new work; the timestamp only drives decay and is
    // itself restricted to post-reset evidence (see lastEvidenceBySkill).
    return { skill, raw, effective: decaySkillScore(raw, lastEvidenceAt, nowMs), lastEvidenceAt };
  });
  const effectiveLevels = skillViews.map((s) => ({ skill: s.skill, score: s.effective, level: scoreToLevel(s.effective) }));

  const readiness = evaluateReadiness(effectiveLevels, currentLevel);
  const skillsOk = readiness.gaps.length === 0;
  const skillsOkCount = CORE_SKILLS.filter((skill) => {
    const view = skillViews.find((s) => s.skill === skill);
    return (view?.effective ?? 0) >= (READINESS_THRESHOLDS[skill] ?? 60);
  }).length;

  const evidence = collectEvidence(db, userId, reset);
  const lessons = readLessons(db, userId, reset?.at ?? null);

  // Walk up from the placement baseline: each step needs full proof at that level.
  let idx = levelIndex(baselineLevel);
  while (idx < CEFR_LEVELS.length - 1) {
    const levelAtStep = CEFR_LEVELS[idx];
    if (!meetsPromotionProof(levelAtStep, skillsOk, evidence, lessons)) break;
    idx += 1;
  }
  const proposedLevel = CEFR_LEVELS[idx];
  const direction: LevelDirection =
    levelIndex(proposedLevel) > levelIndex(currentLevel) ? 'up' : levelIndex(proposedLevel) < levelIndex(currentLevel) ? 'down' : 'same';
  const next = currentLevel === 'C2' ? null : nextCefr(currentLevel);
  const requirements = buildRequirements(currentLevel, skillsOk, skillsOkCount, evidence, lessons);

  return {
    currentLevel,
    baselineLevel,
    proposedLevel,
    resetAt: reset?.at ?? null,
    direction,
    nextLevel: next,
    readyForNext: direction === 'up',
    overall: readiness.overall,
    evidence,
    skills: skillViews,
    requirements,
    gaps: readiness.gaps,
    skillsOkCount,
    skillsTotal: CORE_SKILLS.length,
  };
}

export interface SyncLevelResult {
  level: Cefr;
  previous: Cefr;
  changed: boolean;
  direction: LevelDirection;
  assessment: LevelAssessment;
}

/**
 * Apply the assessed level to the user row. Promotions only happen when the
 * proof for every step is present; a level that is no longer backed by proof
 * falls back toward the placement baseline. Emits a notification on change.
 */
export function syncUserLevel(db: DB, userId: number): SyncLevelResult {
  const before = assessLevel(db, userId);
  const current = before.currentLevel;
  const target = before.proposedLevel;
  if (target === current) {
    return { level: current, previous: current, changed: false, direction: 'same', assessment: before };
  }
  const direction: LevelDirection = levelIndex(target) > levelIndex(current) ? 'up' : 'down';
  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET level = ?, updated_at = ? WHERE id = ?`).run(target, now, userId);

  try {
    const ev = before.evidence;
    if (direction === 'up') {
      db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'level')`).run(
        userId,
        `به سطح ${target} رسیدی! 🎉`,
        `این سطح را با تمرین واقعی به دست آوردی: ${ev.points} امتیاز شواهد در ${ev.activeDays} روز فعال و تسلط بر مهارت‌ها. محتوای سطح ${target} در مسیرت فعال شد.`,
      );
    } else {
      db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'level')`).run(
        userId,
        `سطح تو به ${target} بازگشت`,
        `بر اساس تمرین‌ها و مهارت‌های اخیرت، سطح ${target} با توانایی فعلی‌ات هم‌خوانی بیشتری دارد. با چند روز تمرین منظم دوباره بالا می‌آیی.`,
      );
    }
  } catch {
    /* notification failure must never block the level sync */
  }

  const after = assessLevel(db, userId);
  return { level: target, previous: current, changed: true, direction, assessment: after };
}

export interface LevelResetResult {
  level: Cefr;
  previousLevel: Cefr;
  previousBaseline: Cefr;
  resetAt: string;
  vocabReviewBase: number;
}

/**
 * "Start from zero": put the learner back at A1 with clean mastery.
 *
 * - `users.level` and the placement floor (`placement_level`) both become A1 so
 *   the proof engine can not push the old measured level back on the next app
 *   load (that was the "level moves one step by itself" bug).
 * - Skill mastery scores are zeroed so progress starts fresh.
 * - The reset moment (and the cumulative vocabulary review counter at that
 *   moment) is stored in `profiles.settings_json.levelReset`; every proof query
 *   in this module ignores evidence older than that, so only real work done
 *   from now on can raise the level again.
 * - History is kept: activity log, XP, badges, vocabulary cards, lesson and
 *   conversation records stay in place — they just stop counting as level proof.
 */
export function resetLearnerLevel(db: DB, userId: number): LevelResetResult {
  const user = db.prepare(`SELECT level, placement_level FROM users WHERE id = ?`).get(userId) as
    | { level: string; placement_level: string | null }
    | undefined;
  if (!user) throw new Error('کاربر پیدا نشد.');
  const previousLevel = asCefr(user.level);
  const previousBaseline = asCefr(user.placement_level ?? 'A1');
  const now = new Date().toISOString();
  const vocabReviewBase = num(
    (db.prepare(`SELECT COALESCE(SUM(correct_count + wrong_count), 0) c FROM user_vocabulary WHERE user_id = ?`).get(userId) as { c: number }).c,
  );

  const tx = db.transaction(() => {
    const profile = db.prepare(`SELECT settings_json FROM profiles WHERE user_id = ?`).get(userId) as
      | { settings_json: string | null }
      | undefined;
    const settings = safeJson<Record<string, unknown>>(String(profile?.settings_json || '{}'), {});
    settings.levelReset = { at: now, vocabReviewBase };
    if (profile) {
      db.prepare(`UPDATE profiles SET settings_json = ?, updated_at = ? WHERE user_id = ?`).run(JSON.stringify(settings), now, userId);
    } else {
      db.prepare(`INSERT INTO profiles (user_id, settings_json, updated_at) VALUES (?, ?, ?)`).run(userId, JSON.stringify(settings), now);
    }

    db.prepare(`UPDATE users SET level = 'A1', placement_level = 'A1', updated_at = ? WHERE id = ?`).run(now, userId);

    // Today's cached plan was built for the old level — drop its items so the
    // next dashboard load rebuilds it from A1 (course lesson, review queue…).
    const today = now.slice(0, 10);
    db.prepare(`UPDATE daily_plans SET items_json = '[]', completed_json = '[]', generated_at = ? WHERE user_id = ? AND day = ?`).run(now, userId, today);

    const insertSkill = db.prepare(
      `INSERT OR IGNORE INTO user_skill_levels (user_id, skill, score, level, updated_at) VALUES (?, ?, 0, 'A1', ?)`,
    );
    for (const s of CORE_SKILLS) insertSkill.run(userId, s, now);
    db.prepare(`UPDATE user_skill_levels SET score = 0, level = 'A1', updated_at = ? WHERE user_id = ?`).run(now, userId);

    try {
      db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'level')`).run(
        userId,
        'سطح تو به A1 بازنشانی شد — شروع از صفر 🌱',
        'از این لحظه فقط تمرین واقعی جدیدت شواهد سطح حساب می‌شود. سابقهٔ فعالیت و امتیازهایت محفوظ است، اما برای ارتقا از صفر شروع می‌کنی.',
      );
    } catch {
      /* notification failure must never block the reset */
    }
  });
  tx();

  return { level: RESET_TARGET_LEVEL, previousLevel, previousBaseline, resetAt: now, vocabReviewBase };
}
