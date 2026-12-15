import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { recordSkillEvidence, logActivity, addXp, evaluateAchievements } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';

export const runtime = 'nodejs';

interface Body {
  answers?: Array<number>;
}

/** POST /api/stories/[id]/complete → grade comprehension questions and complete the story */
export const POST = withAuth<{ id: string }>(async ({ user, params, req }) => {
  const db = getDb();
  const s = db.prepare(`SELECT * FROM stories WHERE id = ? AND is_published = 1`).get(params.id) as Record<string, unknown> | undefined;
  if (!s) return fail('داستان پیدا نشد.', 404);

  const body = await readJson<Body>(req);
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const questions = safeJson<Array<{ prompt: string; options: string[]; answerIndex: number; explanationFa: string }>>(String(s.questions_json || '[]'), []);

  let correct = 0;
  const details = questions.map((q, i) => {
    const isCorrect = answers[i] === q.answerIndex;
    if (isCorrect) correct += 1;
    return { prompt: q.prompt, correct: isCorrect, answerIndex: q.answerIndex, explanationFa: q.explanationFa };
  });
  const score = questions.length ? Math.round((correct / questions.length) * 100) : 100;

  const existing = db.prepare(`SELECT status FROM story_progress WHERE user_id = ? AND story_id = ?`).get(user.id, params.id) as { status: string } | undefined;
  const firstCompletion = !existing || existing.status !== 'completed';
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO story_progress (user_id, story_id, status, progress, quiz_score, completed_at, updated_at) VALUES (?, ?, 'completed', 1, ?, ?, ?)
     ON CONFLICT(user_id, story_id) DO UPDATE SET status = 'completed', progress = 1, quiz_score = MAX(story_progress.quiz_score, excluded.quiz_score), completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
  ).run(user.id, params.id, score, now, now);

  recordSkillEvidence(db, user.id, 'reading', score, 0.2);
  recordSkillEvidence(db, user.id, 'listening', score, 0.08);

  let activity = null;
  if (firstCompletion) {
    const xp = Number(s.xp || 30);
    activity = logActivity(db, user.id, { kind: 'story', refId: params.id, labelFa: `داستان «${s.title_fa}»`, xp, minutes: Number(s.estimated_minutes || 6), score });
  } else {
    addXp(db, user.id, 5);
    evaluateAchievements(db, user.id);
  }
  markPlanItemDone(db, user.id, `story-${params.id}`);
  markPlanItemDone(db, user.id, 'weak-reading');

  return ok({ score, correct, total: questions.length, details, firstCompletion, activity });
});
