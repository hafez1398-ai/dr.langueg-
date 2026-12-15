import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { scheduleCard, gradeFromAnswer, reviewPriority, type SrsState } from '@/lib/learning/srs';
import { recordSkillEvidence, logActivity, evaluateAchievements } from '@/lib/learning/engine';
import { markPlanItemDone, dueReviewCount } from '@/lib/learning/planner';

export const runtime = 'nodejs';

/** GET /api/vocabulary/review → due cards (up to `limit`) + upcoming count */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const limit = Math.min(40, Math.max(5, Number(url.searchParams.get('limit') || 15)));
  const now = new Date();

  const due = db
    .prepare(
      `SELECT v.id, v.word, v.ipa, v.meaning_fa, v.definition_en, v.example_en, v.example_fa, v.level, v.category, v.image_key, v.part_of_speech,
              uv.ease, uv.interval_days, uv.repetitions, uv.lapses, uv.due_at, uv.status
       FROM user_vocabulary uv JOIN vocabulary v ON v.id = uv.vocab_id
       WHERE uv.user_id = ? AND uv.due_at <= ?`,
    )
    .all(user.id, now.toISOString()) as Array<Record<string, unknown>>;

  due.sort((a, b) => reviewPriority(String(b.due_at), Number(b.ease), now) - reviewPriority(String(a.due_at), Number(a.ease), now));
  const cards = due.slice(0, limit).map((c) => {
    // build 3 distractors from other vocab (same level preferred) for meaning choice
    const distractors = db
      .prepare(`SELECT word, meaning_fa, image_key FROM vocabulary WHERE id != ? AND level = ? ORDER BY RANDOM() LIMIT 3`)
      .get(c.id, c.level) as Array<{ word: string; meaning_fa: string; image_key: string }> | undefined;
    const pool = Array.isArray(distractors) && distractors.length >= 3
      ? distractors
      : (db.prepare(`SELECT word, meaning_fa, image_key FROM vocabulary WHERE id != ? ORDER BY RANDOM() LIMIT 3`).all(c.id) as Array<{ word: string; meaning_fa: string; image_key: string }>);
    const options = [...pool.map((p) => ({ text: p.meaning_fa, correct: false })), { text: String(c.meaning_fa), correct: true }];
    // deterministic-ish shuffle
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return {
      id: c.id, word: c.word, ipa: c.ipa, meaningFa: c.meaning_fa, definitionEn: c.definition_en, exampleEn: c.example_en, exampleFa: c.example_fa,
      level: c.level, category: c.category, imageKey: c.image_key, partOfSpeech: c.part_of_speech,
      status: c.status, intervalDays: c.interval_days, repetitions: c.repetitions, ease: c.ease,
      options: options.map((o) => o.text),
      answerIndex: options.findIndex((o) => o.correct),
    };
  });

  const totalDue = dueReviewCount(db, user.id);
  const learning = db.prepare(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND status = 'learning' AND due_at > ?`).get(user.id, now.toISOString()) as { c: number };
  const upcoming = db.prepare(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND due_at > ?`).get(user.id, now.toISOString()) as { c: number };

  return ok({ cards, totalDue, shown: cards.length, upcoming: upcoming.c, learningQueue: learning.c });
});

interface Body {
  vocabId?: number;
  correct?: boolean;
  timeMs?: number;
}

/** POST /api/vocabulary/review → grade a card and schedule next review (SM-2) */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const vocabId = Number(body.vocabId);
  if (!vocabId) return fail('شناسهٔ واژه نامعتبر است.');
  const correct = Boolean(body.correct);
  const timeMs = Math.max(0, Number(body.timeMs || 0));

  const uv = db.prepare(`SELECT * FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?`).get(user.id, vocabId) as
    | { ease: number; interval_days: number; repetitions: number; lapses: number; due_at: string; status: string; correct_count: number; wrong_count: number }
    | undefined;
  if (!uv) return fail('این واژه در فهرست مرور شما نیست.', 404);

  const state: SrsState = {
    ease: uv.ease, intervalDays: uv.interval_days, repetitions: uv.repetitions, lapses: uv.lapses,
    dueAt: uv.due_at, status: uv.status as SrsState['status'],
  };
  const quality = gradeFromAnswer(correct, timeMs);
  const next = scheduleCard(state, quality);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE user_vocabulary SET ease = ?, interval_days = ?, repetitions = ?, lapses = ?, due_at = ?, status = ?, last_reviewed_at = ?,
       correct_count = correct_count + ?, wrong_count = wrong_count + ? WHERE user_id = ? AND vocab_id = ?`,
  ).run(next.ease, next.intervalDays, next.repetitions, next.lapses, next.dueAt, next.status, now, correct ? 1 : 0, correct ? 0 : 1, user.id, vocabId);

  recordSkillEvidence(db, user.id, 'vocab', correct ? (quality >= 4 ? 100 : 85) : 25, 0.08);

  const remaining = dueReviewCount(db, user.id);
  let activity = null as ReturnType<typeof logActivity> | null;
  if (remaining === 0) {
    activity = logActivity(db, user.id, { kind: 'review', labelFa: 'مرور هوشمند واژگان', xp: 15, minutes: 4, score: 80 });
    markPlanItemDone(db, user.id, 'review-due');
  }

  return ok({
    vocabId,
    next,
    scheduledDays: next.scheduledDays,
    status: next.status,
    remaining,
    activity,
    newAchievements: evaluateAchievements(db, user.id),
  });
});
