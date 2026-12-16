import type { DB } from '@/lib/db';
import { safeJson } from '@/lib/db';
import { recordSkillEvidence, logActivity, type ActivityResult } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';
import { uid } from '@/lib/utils';

/**
 * Practice sessions — server-authoritative grading
 * ────────────────────────────────────────────────
 * `GET /api/practice` creates a session row holding the exact question ids that
 * were served. Answers are graded by `POST /api/practice/answer` and stored in
 * `practice_answers`. `POST /api/practice/complete` derives the score from the
 * stored answers — the client no longer reports totals/correct counts.
 */

export interface PracticeSession {
  id: string;
  user_id: number;
  skill: string;
  question_ids_json: string;
  started_at: string;
  completed_at: string | null;
  score: number | null;
  result_json: string | null;
}

export interface PracticeAnswerResult {
  questionId: number;
  correct: boolean;
  correctIndex: number;
  explanationFa: string;
  skill: string;
  alreadyAnswered: boolean;
}

export interface PracticeSummary {
  score: number;
  total: number;
  answered: number;
  correct: number;
  xpAwarded: number;
  totalXp: number;
  streak: number;
  newAchievements: ActivityResult['newAchievements'];
  leveledUp: boolean;
  levelDown: boolean;
  level: string;
  replayed: boolean;
}

export function createPracticeSession(db: DB, userId: number, skill: string, questionIds: number[]): string {
  const id = uid('prc_');
  db.prepare(`INSERT INTO practice_sessions (id, user_id, skill, question_ids_json, started_at) VALUES (?, ?, ?, ?, ?)`).run(
    id, userId, skill, JSON.stringify(questionIds), new Date().toISOString(),
  );
  return id;
}

export function getPracticeSession(db: DB, sessionId: string, userId: number): PracticeSession | undefined {
  return db.prepare(`SELECT * FROM practice_sessions WHERE id = ? AND user_id = ?`).get(sessionId, userId) as PracticeSession | undefined;
}

/** Grade and record one answer within a session. Re-answering the same question returns the stored result. */
export function recordPracticeAnswer(
  db: DB,
  input: { sessionId: string; userId: number; questionId: number; answerIndex: number; timeMs: number },
): { ok: true; data: PracticeAnswerResult } | { ok: false; status: number; message: string } {
  const session = getPracticeSession(db, input.sessionId, input.userId);
  if (!session) return { ok: false, status: 404, message: 'جلسهٔ تمرین پیدا نشد یا منقضی شده است.' };
  if (session.completed_at) return { ok: false, status: 409, message: 'این جلسهٔ تمرین قبلاً ثبت شده است.' };

  const questionIds = safeJson<number[]>(session.question_ids_json, []).map(Number);
  if (!questionIds.includes(input.questionId)) return { ok: false, status: 403, message: 'این سؤال در جلسهٔ تمرین تو نیست.' };

  const q = db.prepare(`SELECT id, kind, skill, cefr, options_json, answer_json, explanation_fa FROM questions WHERE id = ? AND is_active = 1`).get(input.questionId) as
    | { id: number; kind: string; skill: string; cefr: string; options_json: string; answer_json: string; explanation_fa: string }
    | undefined;
  if (!q) return { ok: false, status: 404, message: 'سؤال پیدا نشد.' };

  const options = safeJson<string[]>(q.options_json, []);
  const answer = safeJson<string>(q.answer_json, '');
  const correctIndex = options.indexOf(answer);

  const prev = db.prepare(`SELECT answer_index, correct FROM practice_answers WHERE session_id = ? AND question_id = ?`).get(input.sessionId, input.questionId) as
    | { answer_index: number; correct: number }
    | undefined;
  if (prev) {
    return {
      ok: true,
      data: { questionId: q.id, correct: Boolean(prev.correct), correctIndex, explanationFa: q.explanation_fa, skill: q.skill, alreadyAnswered: true },
    };
  }

  const chosen = Number(input.answerIndex);
  const validChosen = Number.isInteger(chosen) && chosen >= 0 && chosen < options.length ? chosen : -1;
  const correct = validChosen >= 0 && validChosen === correctIndex;
  const timeMs = Math.min(10 * 60_000, Math.max(0, Number(input.timeMs) || 0));

  db.prepare(`INSERT INTO practice_answers (session_id, question_id, answer_index, correct, time_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(
    input.sessionId, q.id, validChosen, correct ? 1 : 0, timeMs, new Date().toISOString(),
  );
  db.prepare(`INSERT INTO question_attempts (user_id, question_id, context, correct, response_text, time_ms) VALUES (?, ?, 'practice', ?, ?, ?)`).run(
    input.userId, q.id, correct ? 1 : 0, validChosen >= 0 ? options[validChosen] : '', timeMs,
  );
  if (q.skill) recordSkillEvidence(db, input.userId, q.skill, correct ? 90 : 20, 0.06);

  return { ok: true, data: { questionId: q.id, correct, correctIndex, explanationFa: q.explanation_fa, skill: q.skill, alreadyAnswered: false } };
}

/** Complete a session: score, skill evidence, XP. Idempotent — replays return the stored summary. */
export function completePracticeSession(
  db: DB,
  input: { sessionId: string; userId: number; minutes?: number },
): { ok: true; data: PracticeSummary } | { ok: false; status: number; message: string } {
  const session = getPracticeSession(db, input.sessionId, input.userId);
  if (!session) return { ok: false, status: 404, message: 'جلسهٔ تمرین پیدا نشد یا منقضی شده است.' };

  if (session.completed_at && session.result_json) {
    const stored = safeJson<PracticeSummary | null>(session.result_json, null);
    if (stored) return { ok: true, data: { ...stored, replayed: true } };
  }

  const questionIds = safeJson<number[]>(session.question_ids_json, []);
  const total = Math.max(1, questionIds.length);
  const agg = db.prepare(`SELECT COUNT(*) answered, COALESCE(SUM(correct), 0) correct FROM practice_answers WHERE session_id = ?`).get(input.sessionId) as
    | { answered: number; correct: number }
    | undefined;
  const answered = agg?.answered || 0;
  const correct = agg?.correct || 0;
  if (answered === 0) return { ok: false, status: 400, message: 'هیچ پاسخی در این جلسه ثبت نشده است.' };

  const skill = session.skill || 'mixed';
  const ratio = correct / total;
  const score = Math.round(ratio * 100);
  const minutes = Math.min(60, Math.max(1, Number(input.minutes) || Math.ceil(total * 0.5)));

  const labelMap: Record<string, string> = {
    vocab: 'تمرین واژگان', grammar: 'تمرین گرامر', listening: 'تمرین شنیداری', mixed: 'تمرین ترکیبی', reading: 'تمرین درک مطلب',
  };
  const xp = Math.max(8, Math.round(10 + ratio * 20));
  const activity = logActivity(db, input.userId, { kind: 'quiz', refId: skill, labelFa: labelMap[skill] || 'تمرین', xp, minutes, score });
  if (skill !== 'mixed') recordSkillEvidence(db, input.userId, skill, score, 0.15);
  else {
    for (const s of ['vocab', 'grammar', 'listening']) recordSkillEvidence(db, input.userId, s, score, 0.08);
  }
  markPlanItemDone(db, input.userId, `weak-${skill}`);
  markPlanItemDone(db, input.userId, 'quiz-daily');
  markPlanItemDone(db, input.userId, 'weak-vocab');
  markPlanItemDone(db, input.userId, 'weak-listening');

  const summary: PracticeSummary = {
    score,
    total,
    answered,
    correct,
    xpAwarded: activity.xpAwarded,
    totalXp: activity.totalXp,
    streak: activity.streak,
    newAchievements: activity.newAchievements,
    leveledUp: activity.leveledUp,
    levelDown: activity.levelDown,
    level: activity.level,
    replayed: false,
  };
  db.prepare(`UPDATE practice_sessions SET completed_at = ?, score = ?, result_json = ? WHERE id = ?`).run(
    new Date().toISOString(), score, JSON.stringify(summary), input.sessionId,
  );
  return { ok: true, data: summary };
}
