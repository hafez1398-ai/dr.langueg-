/**
 * Spaced Repetition Scheduler (SM-2 variant, adaptive for language learning)
 *
 * A learner answers a vocabulary card with a quality grade 0..5:
 *   0 = complete blackout, 1 = wrong but remembered on reveal, 2 = wrong (familiar),
 *   3 = correct with difficulty, 4 = correct (hesitated), 5 = correct & instant.
 *
 * Grades ≥ 3 promote the card along expanding intervals; grades < 3 reset the
 * repetition chain but keep the ease factor (which decays gradually).
 */

export type CardStatus = 'learning' | 'review' | 'mastered';

export interface SrsState {
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: string;
  status: CardStatus;
}

export interface SrsResult extends SrsState {
  /** human-readable interval label in days */
  scheduledDays: number;
}

const MIN_EASE = 1.3;
const MASTERED_INTERVAL_DAYS = 21;
const MASTERED_REPS = 3;
/** New / lapsed cards come back quickly (10 minutes). */
const RELEARN_MINUTES = 10;

export function scheduleCard(state: SrsState, quality: number, now: Date = new Date()): SrsResult {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  let { ease, intervalDays, repetitions, lapses } = state;

  // Update ease factor (SM-2 formula, gently damped)
  ease = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease = Math.max(MIN_EASE, Math.min(3.0, Number(ease.toFixed(3))));

  if (q < 3) {
    // Failure: back to learning queue, short relearn interval
    repetitions = 0;
    lapses += 1;
    intervalDays = 0;
    const due = new Date(now.getTime() + RELEARN_MINUTES * 60_000);
    return {
      ease,
      intervalDays,
      repetitions,
      lapses,
      dueAt: due.toISOString(),
      status: 'learning',
      scheduledDays: 0,
    };
  }

  repetitions += 1;
  if (repetitions === 1) intervalDays = 1;
  else if (repetitions === 2) intervalDays = 6;
  else intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * ease));

  // "Hard" answers barely grow the interval
  if (q === 3) intervalDays = Math.max(1, Math.round(intervalDays * 0.6));
  // "Easy" answers get a small bonus
  if (q === 5) intervalDays = Math.min(365, Math.round(intervalDays * 1.15));

  intervalDays = Math.min(365, intervalDays);

  let status: CardStatus = 'review';
  if (repetitions >= MASTERED_REPS && intervalDays >= MASTERED_INTERVAL_DAYS) status = 'mastered';

  const due = new Date(now.getTime() + intervalDays * 24 * 60 * 60_000);
  return {
    ease,
    intervalDays,
    repetitions,
    lapses,
    dueAt: due.toISOString(),
    status,
    scheduledDays: intervalDays,
  };
}

/** Convert a correct/incorrect binary result + response time into a 0..5 quality grade. */
export function gradeFromAnswer(correct: boolean, timeMs: number, difficultyHint = 0): number {
  if (!correct) return difficultyHint > 0.6 ? 1 : 2;
  // faster answers → higher grade
  if (timeMs <= 2500) return 5;
  if (timeMs <= 5000) return 4;
  if (timeMs <= 8000) return 4;
  return 3;
}

/**
 * Estimate retention probability at time t (Ebbinghaus-style forgetting curve
 * with stability derived from the current interval).
 */
export function retentionProbability(intervalDays: number, elapsedDays: number): number {
  if (elapsedDays <= 0) return 1;
  const stability = Math.max(1, intervalDays * 1.6);
  return Math.exp(-elapsedDays / stability);
}

/** Whether a card has been forgotten (due and retention below threshold). */
export function isForgotten(dueAt: string, intervalDays: number, now: Date = new Date()): boolean {
  const elapsed = (now.getTime() - new Date(dueAt).getTime()) / (24 * 3600 * 1000) + intervalDays;
  if (elapsed <= intervalDays) return false;
  return retentionProbability(intervalDays, elapsed - intervalDays) < 0.7;
}

/** Order due cards: most overdue & weakest first (utility = urgency × difficulty). */
export function reviewPriority(dueAt: string, ease: number, now: Date = new Date()): number {
  const overdueDays = Math.max(0, (now.getTime() - new Date(dueAt).getTime()) / (24 * 3600 * 1000));
  const weakness = Math.max(0.2, 3.0 - ease);
  return overdueDays * weakness;
}
