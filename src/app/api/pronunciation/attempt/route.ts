import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { scorePronunciation } from '@/lib/audio/pronunciation';
import { recordSkillEvidence, logActivity } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';

export const runtime = 'nodejs';

interface Body {
  itemId?: string;
  transcript?: string;
  target?: 'word' | 'sentence';
}

/** POST /api/pronunciation/attempt → score a spoken attempt against the target */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const item = db.prepare(`SELECT id, word, sentence_en FROM pronunciation_items WHERE id = ?`).get(body.itemId || '') as
    | { id: string; word: string; sentence_en: string }
    | undefined;
  if (!item) return fail('تمرین تلفظ پیدا نشد.', 404);
  const target = body.target === 'word' ? item.word : item.sentence_en;
  const transcript = (body.transcript || '').trim();
  if (!transcript) return fail('صدایی شناسایی نشد. دوباره تلاش کن.');

  const score = scorePronunciation(target, transcript);
  const now = new Date().toISOString();

  db.prepare(`INSERT INTO pronunciation_attempts (user_id, item_id, score, transcript) VALUES (?, ?, ?, ?)`).run(user.id, item.id, score.score, transcript.slice(0, 500));
  db.prepare(
    `INSERT INTO user_pronunciation (user_id, item_id, best_score, attempts, updated_at) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(user_id, item_id) DO UPDATE SET best_score = MAX(user_pronunciation.best_score, excluded.best_score), attempts = user_pronunciation.attempts + 1, updated_at = excluded.updated_at`,
  ).run(user.id, item.id, score.score, now);

  recordSkillEvidence(db, user.id, 'pronunciation', score.score, 0.12);
  recordSkillEvidence(db, user.id, 'speaking', score.score, 0.05);

  let activity = null;
  if (score.score >= 70) {
    const last = db.prepare(`SELECT created_at FROM activity_log WHERE user_id = ? AND kind = 'pronunciation' ORDER BY id DESC LIMIT 1`).get(user.id) as { created_at: string } | undefined;
    const recent = last && Date.now() - new Date(last.created_at).getTime() < 3 * 60_000;
    if (!recent) {
      activity = logActivity(db, user.id, { kind: 'pronunciation', refId: item.id, labelFa: 'تمرین تلفظ', xp: 10, minutes: 2, score: score.score });
    }
    markPlanItemDone(db, user.id, 'weak-pronunciation');
    markPlanItemDone(db, user.id, 'pronunciation-daily');
  }

  return ok({ score, transcript, target, activity });
});
