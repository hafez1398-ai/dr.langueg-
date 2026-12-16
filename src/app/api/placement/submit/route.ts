import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { PLACEMENT_QUESTIONS, evaluatePlacement, scoreOpenAnswer, type PlacementEvaluationInput } from '@/content/placement';
import { logActivity, recordSkillEvidence, ensureSkillRows, addNotification } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';
import { scorePronunciation } from '@/lib/audio/pronunciation';
import { detectErrors } from '@/lib/ai/errors';

export const runtime = 'nodejs';

interface AnswerPayload {
  questionId: string;
  answerIndex?: number;
  text?: string;
  score?: number; // client-side pronunciation score (0..100), re-validated here when transcript text is provided
}

interface Body {
  sessionId?: string;
  answers?: AnswerPayload[];
}

/** POST /api/placement/submit → score the placement test, build the learning profile */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const byQuestion = new Map(PLACEMENT_QUESTIONS.map((q) => [q.id, q]));

  const evaluations: PlacementEvaluationInput[] = [];
  const perSkillHits: Record<string, Array<{ correct: boolean; score: number }>> = {};

  for (const a of answers) {
    const q = byQuestion.get(a.questionId);
    if (!q) continue;
    let correct = false;
    let score: number | undefined;
    let skill = q.stage === 'writing' ? 'grammar' : q.stage === 'pronunciation' ? 'pronunciation' : q.stage === 'conversation' ? 'speaking' : q.stage === 'listening' ? 'listening' : q.stage === 'reading' ? 'reading' : q.stage;

    if (q.stage === 'conversation') {
      if (q.id === 'pc1') {
        const r = scoreOpenAnswer(a.text || '', 6, ['name', 'from', 'am', 'is', 'student', 'work', 'live', 'my', 'i']);
        correct = r.correct; score = r.score;
      } else {
        const r = scoreOpenAnswer(a.text || '', 8, ['went', 'was', 'were', 'visited', 'had', 'played', 'watched', 'last', 'weekend', 'i', 'we']);
        const errs = detectErrors(a.text || '');
        const adjusted = Math.max(0, r.score - errs.length * 6);
        correct = adjusted >= 55; score = adjusted;
      }
    } else if (q.stage === 'pronunciation') {
      const target = q.answer || q.prompt;
      const transcript = (a.text || '').trim();
      if (transcript) {
        const s = scorePronunciation(target, transcript);
        score = s.score;
        correct = s.score >= 60;
      } else if (typeof a.score === 'number') {
        score = Math.max(0, Math.min(100, Math.round(a.score)));
        correct = score >= 60;
      } else {
        score = 0; correct = false;
      }
    } else if (q.kind === 'build') {
      const given = (a.text || '').trim().replace(/\s+/g, ' ').replace(/[.,!?]/g, '').toLowerCase();
      const expected = (q.answer || '').replace(/\s+/g, ' ').replace(/[.,!?]/g, '').toLowerCase();
      correct = given === expected;
    } else {
      correct = a.answerIndex !== undefined && a.answerIndex === q.answerIndex;
    }

    evaluations.push({ questionId: q.id, correct, score });
    const key = q.stage === 'vocab' ? 'vocab' : q.stage === 'grammar' ? 'grammar' : q.stage === 'reading' ? 'reading' : q.stage === 'listening' ? 'listening' : q.stage === 'conversation' ? 'speaking' : q.stage === 'pronunciation' ? 'pronunciation' : 'grammar';
    perSkillHits[key] = perSkillHits[key] || [];
    perSkillHits[key].push({ correct, score: score ?? (correct ? 100 : 0) });
  }

  const result = evaluatePlacement(evaluations);
  const now = new Date().toISOString();

  // Ensure a session row exists (in case submit is called without start)
  let sessionId = body.sessionId;
  if (sessionId) {
    const exists = db.prepare(`SELECT id FROM placement_sessions WHERE id = ? AND user_id = ?`).get(sessionId, user.id);
    if (!exists) sessionId = undefined;
  }
  if (!sessionId) {
    sessionId = `plc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    db.prepare(`INSERT INTO placement_sessions (id, user_id, status, current_step, total_steps, answers_json, started_at) VALUES (?, ?, 'in_progress', 0, 7, '[]', ?)`).run(sessionId, user.id, now);
  }

  db.prepare(
    `UPDATE placement_sessions SET status = 'completed', answers_json = ?, result_level = ?, result_json = ?, completed_at = ?, current_step = total_steps WHERE id = ?`,
  ).run(JSON.stringify(answers), result.level, JSON.stringify(result), now, sessionId);

  // Record placement answers as question attempts for analytics
  const qById = new Map(PLACEMENT_QUESTIONS.map((q) => [q.id, q]));
  for (const e of evaluations) {
    const q = qById.get(e.questionId);
    if (!q) continue;
    db.prepare(`INSERT INTO question_attempts (user_id, context, correct, response_text) VALUES (?, 'placement', ?, ?)`).run(user.id, e.correct ? 1 : 0, q.kind === 'speak' ? 'speech' : String(q.answer ?? ''));
  }

  // Update the learner profile: level, placement level, skill baselines
  db.prepare(`UPDATE users SET level = ?, placement_level = ?, updated_at = ? WHERE id = ?`).run(result.level, result.level, now, user.id);
  db.prepare(`UPDATE profiles SET onboarding_completed = 1, updated_at = ? WHERE user_id = ?`).run(now, user.id);
  // A fresh placement test is an explicit re-measurement: drop any earlier
  // "start from zero" gate so the new result becomes the new baseline.
  try {
    const prof = db.prepare(`SELECT settings_json FROM profiles WHERE user_id = ?`).get(user.id) as { settings_json: string | null } | undefined;
    if (prof) {
      const settings = JSON.parse(String(prof.settings_json || '{}')) as Record<string, unknown>;
      if (settings && typeof settings === 'object' && 'levelReset' in settings) {
        delete settings.levelReset;
        db.prepare(`UPDATE profiles SET settings_json = ?, updated_at = ? WHERE user_id = ?`).run(JSON.stringify(settings), now, user.id);
      }
    }
  } catch {
    /* reset metadata is best-effort here — never block the placement result */
  }
  ensureSkillRows(db, user.id);
  for (const [skill, hits] of Object.entries(perSkillHits)) {
    const avg = hits.reduce((s, h) => s + h.score, 0) / Math.max(1, hits.length);
    // Placement sets the baseline rather than blending with zero
    db.prepare(`UPDATE user_skill_levels SET score = ?, level = ?, updated_at = ? WHERE user_id = ? AND skill = ?`).run(
      Math.round(Math.min(100, Math.max(0, avg))), result.level, now, user.id, skill,
    );
  }

  // Add weak words to the review queue? Add all placement vocab words at the user's level to the SRS queue.
  const vocabRows = db.prepare(`SELECT id FROM vocabulary WHERE level = ? ORDER BY id LIMIT 12`).all(result.level) as Array<{ id: number }>;
  const insUV = db.prepare(`INSERT OR IGNORE INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at, created_at) VALUES (?, ?, 'learning', 2.5, 0, 0, 0, ?, ?)`);
  for (const v of vocabRows) insUV.run(user.id, v.id, now, now);

  const activity = logActivity(db, user.id, { kind: 'placement', labelFa: 'آزمون تعیین سطح هوشمند', xp: 40, minutes: 8, score: result.accuracy });
  addNotification(db, user.id, `سطح تو مشخص شد: ${result.level} 🎯`, result.summaryFa, 'level');
  markPlanItemDone(db, user.id, 'placement');

  return ok({ sessionId, result, activity });
});
