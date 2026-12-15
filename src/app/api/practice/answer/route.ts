import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { recordSkillEvidence, logActivity } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';

export const runtime = 'nodejs';

interface Body {
  questionId?: number;
  answerIndex?: number;
  timeMs?: number;
}

/** POST /api/practice/answer → grade a single practice question, update skill mastery */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const questionId = Number(body.questionId);
  if (!questionId) return fail('شناسهٔ سؤال نامعتبر است.');
  const q = db.prepare(`SELECT id, kind, skill, cefr, options_json, answer_json, explanation_fa FROM questions WHERE id = ? AND is_active = 1`).get(questionId) as
    | { id: number; kind: string; skill: string; cefr: string; options_json: string; answer_json: string; explanation_fa: string }
    | undefined;
  if (!q) return fail('سؤال پیدا نشد.', 404);

  const options = safeJson<string[]>(q.options_json, []);
  const answer = safeJson<string>(q.answer_json, '');
  const correctIndex = options.indexOf(answer);
  const chosen = Number(body.answerIndex);
  const correct = chosen === correctIndex;

  db.prepare(`INSERT INTO question_attempts (user_id, question_id, context, correct, response_text, time_ms) VALUES (?, ?, 'practice', ?, ?, ?)`).run(
    user.id, questionId, correct ? 1 : 0, options[chosen] ?? '', Math.max(0, Number(body.timeMs || 0)),
  );

  // Update the skill's mastery slightly per answer
  recordSkillEvidence(db, user.id, q.skill, correct ? 90 : 20, 0.06);

  return ok({
    questionId,
    correct,
    correctIndex,
    explanationFa: q.explanation_fa,
  });
});
