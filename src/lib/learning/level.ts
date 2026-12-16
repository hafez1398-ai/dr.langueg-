import type { DB } from '@/lib/db';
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

/** Raw mastery scores for the six core skills (missing rows count as 0). */
function readSkills(db: DB, userId: number): Map<string, number> {
  const rows = db.prepare(`SELECT skill, score FROM user_skill_levels WHERE user_id = ?`).all(userId) as Array<{ skill: string; score: number }>;
  const map = new Map<string, number>();
  for (const s of CORE_SKILLS) map.set(s, 0);
  for (const r of rows) if (map.has(r.skill)) map.set(r.skill, num(r.score));
  return map;
}

/** Timestamp of the last piece of evidence recorded for each skill. */
function lastEvidenceBySkill(db: DB, userId: number): Record<string, string | null> {
  const one = (sql: string, ...params: unknown[]): string | null => {
    const row = db.prepare(sql).get(...params) as { t: string | null } | undefined;
    return row?.t ?? null;
  };
  const qBySkill = (skill: string) =>
    one(
      `SELECT MAX(qa.created_at) t FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
       WHERE qa.user_id = ? AND q.skill = ?`,
      userId, skill,
    );
  const lessonLatest = one(
    `SELECT MAX(lp.completed_at) t FROM lesson_progress lp WHERE lp.user_id = ? AND lp.status = 'completed'`,
    userId,
  );
  return {
    vocab: latestIso(
      one(`SELECT MAX(last_reviewed_at) t FROM user_vocabulary WHERE user_id = ?`, userId),
      qBySkill('vocab'),
    ),
    grammar: latestIso(
      one(`SELECT MAX(last_practiced_at) t FROM user_grammar WHERE user_id = ?`, userId),
      qBySkill('grammar'),
    ),
    listening: latestIso(qBySkill('listening'), lessonLatest),
    speaking: latestIso(
      one(`SELECT MAX(ended_at) t FROM conversation_sessions WHERE user_id = ?`, userId),
      one(`SELECT MAX(created_at) t FROM pronunciation_attempts WHERE user_id = ?`, userId),
    ),
    reading: latestIso(
      one(`SELECT MAX(completed_at) t FROM story_progress WHERE user_id = ?`, userId),
      qBySkill('reading'),
    ),
    pronunciation: one(`SELECT MAX(created_at) t FROM pronunciation_attempts WHERE user_id = ?`, userId),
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

function readLessons(db: DB, userId: number): LessonsInfo {
  const totals = new Map<string, number>();
  const completed = new Map<string, number>();
  const totalRows = db.prepare(`SELECT cefr, COUNT(*) c FROM lessons WHERE is_published = 1 GROUP BY cefr`).all() as Array<{ cefr: string; c: number }>;
  for (const r of totalRows) totals.set(r.cefr, num(r.c));
  const doneRows = db
    .prepare(
      `SELECT l.cefr, COUNT(*) c FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
       WHERE lp.user_id = ? AND lp.status = 'completed' AND l.is_published = 1 GROUP BY l.cefr`,
    )
    .all(userId) as Array<{ cefr: string; c: number }>;
  for (const r of doneRows) completed.set(r.cefr, num(r.c));
  return { totals, completed };
}

/** Number of lessons at a level a learner should finish before moving on. */
export function lessonsRequiredFor(totalAtLevel: number): number {
  if (totalAtLevel <= 0) return 0;
  return Math.min(6, Math.max(2, Math.ceil(totalAtLevel * 0.4)));
}

export function collectEvidence(db: DB, userId: number): LevelEvidence {
  const one = <T>(sql: string, ...params: unknown[]): T => db.prepare(sql).get(...params) as T;
  const qAttempts = num(one<{ c: number }>(`SELECT COUNT(*) c FROM question_attempts WHERE user_id = ? AND context != 'placement'`, userId).c);
  const vocabReviews = num(one<{ c: number }>(`SELECT COALESCE(SUM(correct_count + wrong_count), 0) c FROM user_vocabulary WHERE user_id = ?`, userId).c);
  const pronAttempts = num(one<{ c: number }>(`SELECT COUNT(*) c FROM pronunciation_attempts WHERE user_id = ?`, userId).c);
  const convTurns = num(one<{ c: number }>(`SELECT COUNT(*) c FROM conversation_messages cm JOIN conversation_sessions cs ON cs.id = cm.session_id WHERE cs.user_id = ? AND cm.role = 'user'`, userId).c);
  const lessonsCompleted = num(one<{ c: number }>(`SELECT COUNT(*) c FROM lesson_progress WHERE user_id = ? AND status = 'completed'`, userId).c);
  const storiesCompleted = num(one<{ c: number }>(`SELECT COUNT(*) c FROM story_progress WHERE user_id = ? AND status = 'completed'`, userId).c);
  const activeDays = num(one<{ c: number }>(`SELECT COUNT(DISTINCT day) c FROM activity_log WHERE user_id = ?`, userId).c);
  const lastActivity = one<{ t: string | null }>(`SELECT MAX(created_at) t FROM activity_log WHERE user_id = ?`, userId).t;
  const recentRows = db
    .prepare(`SELECT correct FROM question_attempts WHERE user_id = ? AND context != 'placement' ORDER BY id DESC LIMIT 40`)
    .all(userId) as Array<{ correct: number }>;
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
  const baselineLevel = asCefr(user?.placement_level ?? 'A1');

  const rawSkills = readSkills(db, userId);
  const lastBySkill = lastEvidenceBySkill(db, userId);
  const nowMs = Date.now();

  const skillViews: LevelSkillView[] = CORE_SKILLS.map((skill) => {
    const raw = rawSkills.get(skill) ?? 0;
    const lastEvidenceAt = lastBySkill[skill] ?? null;
    return { skill, raw, effective: decaySkillScore(raw, lastEvidenceAt, nowMs), lastEvidenceAt };
  });
  const effectiveLevels = skillViews.map((s) => ({ skill: s.skill, score: s.effective, level: scoreToLevel(s.effective) }));

  const readiness = evaluateReadiness(effectiveLevels, currentLevel);
  const skillsOk = readiness.gaps.length === 0;
  const skillsOkCount = CORE_SKILLS.filter((skill) => {
    const view = skillViews.find((s) => s.skill === skill);
    return (view?.effective ?? 0) >= (READINESS_THRESHOLDS[skill] ?? 60);
  }).length;

  const evidence = collectEvidence(db, userId);
  const lessons = readLessons(db, userId);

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
