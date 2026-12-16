import { getDb } from '@/lib/db';
import { withAuth, ok, enforceRateLimit } from '@/lib/api';
import { assessLevel, resetLearnerLevel } from '@/lib/learning/level';

export const runtime = 'nodejs';

/**
 * POST /api/level/reset → «شروع از صفر»
 *
 * Puts the learner back at A1: level + placement floor become A1, skill
 * mastery is zeroed and the reset moment is recorded so only evidence produced
 * from now on counts toward the next promotion. The level then stays at A1 on
 * every app load until real new work proves a higher level (nothing "advances
 * by itself" any more). History (XP, badges, completed lessons, vocabulary
 * cards) is kept.
 */
export const POST = withAuth(async ({ user }) => {
  enforceRateLimit(`level-reset:${user.id}`, 5, 10 * 60_000, 'تعداد بازنشانی سطح زیاد است. کمی بعد دوباره تلاش کن.');
  const db = getDb();
  const reset = resetLearnerLevel(db, user.id);
  const assessment = assessLevel(db, user.id);
  return ok({ ...reset, assessment });
});
