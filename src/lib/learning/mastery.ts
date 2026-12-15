import { CEFR_LEVELS, clamp, type Cefr, levelIndex } from '@/lib/utils';

/**
 * Mastery model
 * ─────────────
 * Each skill keeps a 0..100 mastery score that is updated with an
 * exponential moving average (EMA). Recent evidence weighs more, so the
 * score reacts to improvement — and to forgetting.
 */

export interface SkillLevelRow {
  skill: string;
  score: number;
  level: string;
}

/** EMA update: `alpha` controls how strongly the newest observation moves the score. */
export function updateMastery(current: number, observation: number, weight = 0.25): number {
  const obs = clamp(observation, 0, 100);
  const next = current * (1 - weight) + obs * weight;
  return Math.round(clamp(next, 0, 100) * 10) / 10;
}

/** Map a 0..100 mastery score to a CEFR level. */
export function scoreToLevel(score: number): Cefr {
  const s = clamp(score, 0, 100);
  if (s < 20) return 'A1';
  if (s < 38) return 'A2';
  if (s < 56) return 'B1';
  if (s < 72) return 'B2';
  if (s < 88) return 'C1';
  return 'C2';
}

/** Level thresholds (minimum mastery per skill) required to be ready for the next level. */
export const READINESS_THRESHOLDS: Record<string, number> = {
  vocab: 65,
  grammar: 60,
  listening: 60,
  speaking: 55,
  reading: 62,
  pronunciation: 58,
};

export interface ReadinessReport {
  ready: boolean;
  nextLevel: Cefr | null;
  overall: number;
  gaps: Array<{ skill: string; score: number; required: number; gap: number }>;
}

/**
 * Decide whether the learner is ready to move to the next CEFR level.
 * All six core skills must clear their thresholds; the overall score is a
 * weighted average where productive skills count slightly more.
 */
export function evaluateReadiness(levels: SkillLevelRow[], currentLevel: string): ReadinessReport {
  const weights: Record<string, number> = {
    vocab: 1.1,
    grammar: 1.0,
    listening: 1.0,
    speaking: 1.2,
    reading: 0.9,
    pronunciation: 0.9,
  };
  const bySkill = new Map(levels.map((l) => [l.skill, l.score]));
  let totalW = 0;
  let sum = 0;
  const gaps: ReadinessReport['gaps'] = [];

  for (const [skill, required] of Object.entries(READINESS_THRESHOLDS)) {
    const score = bySkill.get(skill) ?? 0;
    totalW += weights[skill];
    sum += score * weights[skill];
    if (score < required) gaps.push({ skill, score, required, gap: Math.round((required - score) * 10) / 10 });
  }

  const overall = totalW ? Math.round((sum / totalW) * 10) / 10 : 0;
  const idx = levelIndex(currentLevel);
  const nextLevel = idx < CEFR_LEVELS.length - 1 ? CEFR_LEVELS[idx + 1] : null;
  const ready = gaps.length === 0 && nextLevel !== null;
  gaps.sort((a, b) => b.gap - a.gap);
  return { ready, nextLevel, overall, gaps };
}

/** Determine the strongest and weakest skills for feedback. */
export function skillExtremes(levels: SkillLevelRow[]): { strongest?: SkillLevelRow; weakest?: SkillLevelRow } {
  if (!levels.length) return {};
  const sorted = [...levels].sort((a, b) => b.score - a.score);
  return { strongest: sorted[0], weakest: sorted[sorted.length - 1] };
}

/** Describe a mastery score in Persian. */
export function masteryLabelFa(score: number): string {
  if (score >= 85) return 'تسلط بالا';
  if (score >= 65) return 'خوب';
  if (score >= 45) return 'در حال پیشرفت';
  if (score >= 25) return 'نیاز به تمرین';
  return 'تازه شروع‌شده';
}
