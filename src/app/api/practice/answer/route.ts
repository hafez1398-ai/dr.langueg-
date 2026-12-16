import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { recordPracticeAnswer } from '@/lib/learning/practice';

export const runtime = 'nodejs';

interface Body {
  sessionId?: string;
  questionId?: number;
  answerIndex?: number;
  timeMs?: number;
}

/**
 * POST /api/practice/answer → grade one answer inside a practice session.
 * The session must be one created by GET /api/practice for this user, and the
 * question must be part of that session.
 */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const questionId = Number(body.questionId);
  if (!questionId) return fail('شناسهٔ سؤال نامعتبر است.');
  if (!body.sessionId) return fail('جلسهٔ تمرین نامعتبر است. تمرین را دوباره شروع کن.', 400);

  const res = recordPracticeAnswer(db, {
    sessionId: body.sessionId,
    userId: user.id,
    questionId,
    answerIndex: Number(body.answerIndex),
    timeMs: Number(body.timeMs || 0),
  });
  if (!res.ok) return fail(res.message, res.status);
  return ok(res.data);
});
