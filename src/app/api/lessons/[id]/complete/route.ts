import { withAuth, ok, fail, readJson } from '@/lib/api';
import { getDb } from '@/lib/db';
import { completeLessonAttempt } from '@/lib/learning/lesson-sessions';

export const runtime = 'nodejs';

interface Body {
  attemptId?: string;
  timeSpentSec?: number;
}

/**
 * POST /api/lessons/[id]/complete
 * Completes the lesson from the answers already stored in the attempt row
 * (see /grade). The client no longer sends results or scores.
 */
export const POST = withAuth<{ id: string }>(async ({ user, params, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const outcome = completeLessonAttempt(db, {
    attemptId: body.attemptId,
    userId: user.id,
    lessonId: params.id,
    timeSpentSec: body.timeSpentSec,
  });
  if (!outcome.ok) return fail(outcome.message, outcome.status);
  return ok(outcome.data);
});
