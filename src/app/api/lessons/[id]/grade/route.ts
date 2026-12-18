import { withAuth, ok, fail, readJson } from '@/lib/api';
import { getDb, safeJson } from '@/lib/db';
import { recordLessonAnswer } from '@/lib/learning/lesson-sessions';
import type { LessonSectionRow } from '@/lib/learning/lesson-grading';
import { normalizeSentence } from '@/lib/client-utils';

export const runtime = 'nodejs';

interface Body {
  attemptId?: string;
  sectionId?: number;
  answer?: { kind?: string; index?: number; tokens?: string[]; transcript?: string };
}

/**
 * POST /api/lessons/[id]/grade
 * Server-side grading for one lesson section. Returns correctness + the
 * canonical answer for the explanation panel. The first answer per section
 * wins and is stored in the attempt row used by `/complete`.
 */
export const POST = withAuth<{ id: string }>(async ({ user, params, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const sectionId = Number(body.sectionId);
  if (!Number.isInteger(sectionId) || sectionId <= 0) return fail('شناسهٔ بخش نامعتبر است.');
  const a = body.answer || {};
  const kind = String(a.kind || '');
  if (!['choice', 'tokens', 'speak'].includes(kind)) return fail('نوع پاسخ نامعتبر است.');

  const outcome = recordLessonAnswer(db, {
    attemptId: body.attemptId,
    userId: user.id,
    lessonId: params.id,
    sectionId,
    answer:
      kind === 'choice'
        ? { kind: 'choice', index: Number(a.index) }
        : kind === 'tokens'
          ? { kind: 'tokens', tokens: Array.isArray(a.tokens) ? a.tokens.map(String) : [] }
          : { kind: 'speak', transcript: String(a.transcript || '') },
  });
  if (!outcome.ok) return fail(outcome.message, outcome.status);

  // Explanation payload: the stored section carries the canonical answer, so
  // the UI can reveal it after the learner's answer was graded.
  const row = db.prepare(`SELECT kind, payload_json FROM lesson_sections WHERE id = ? AND lesson_id = ?`).get(sectionId, params.id) as
    | { kind: string; payload_json: string }
    | undefined;
  const payload = safeJson<Record<string, unknown>>(row?.payload_json, {});
  const extra: Record<string, unknown> = {};
  if (row?.kind === 'build_sentence') {
    const answer = Array.isArray(payload.answer) ? (payload.answer as unknown[]).map(String) : [];
    extra.correctText = normalizeSentence(answer.join(' '));
    extra.correctTokens = answer;
  } else if (row?.kind === 'image_choose' || row?.kind === 'listen_choose' || row?.kind === 'fill_blank') {
    extra.correctIndex = Number(payload.answerIndex ?? -1);
  }

  return ok({
    attemptId: outcome.attemptId,
    sectionId,
    kind: outcome.result.kind,
    correct: outcome.result.correct,
    score: outcome.result.score,
    skipped: outcome.result.skipped,
    alreadyAnswered: outcome.alreadyAnswered,
    ...extra,
  });
});
