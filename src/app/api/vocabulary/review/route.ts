import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { reviewPriority } from '@/lib/learning/srs';
import { dueReviewCount } from '@/lib/learning/planner';
import { createReviewReceipt, gradeReviewCard } from '@/lib/learning/review';

export const runtime = 'nodejs';

/**
 * GET /api/vocabulary/review → due cards (up to `limit`) + upcoming count.
 * Each card gets a single-use receipt row recording the correct option index.
 * The client receives the options + receiptId but NOT the answer index, so the
 * correctness of the learner's choice is decided by the server on POST.
 */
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
    const distractors = db
      .prepare(`SELECT word, meaning_fa, image_key FROM vocabulary WHERE id != ? AND level = ? ORDER BY RANDOM() LIMIT 3`)
      .all(c.id, c.level) as Array<{ word: string; meaning_fa: string; image_key: string }>;
    const pool = distractors.length >= 3
      ? distractors
      : (db.prepare(`SELECT word, meaning_fa, image_key FROM vocabulary WHERE id != ? ORDER BY RANDOM() LIMIT 3`).all(c.id) as Array<{ word: string; meaning_fa: string; image_key: string }>);
    const options = [...pool.map((p) => ({ text: p.meaning_fa, correct: false })), { text: String(c.meaning_fa), correct: true }];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    const answerIndex = options.findIndex((o) => o.correct);
    const receiptId = createReviewReceipt(db, user.id, Number(c.id), answerIndex, options.length);
    return {
      id: c.id, word: c.word, ipa: c.ipa, meaningFa: c.meaning_fa, definitionEn: c.definition_en, exampleEn: c.example_en, exampleFa: c.example_fa,
      level: c.level, category: c.category, imageKey: c.image_key, partOfSpeech: c.part_of_speech,
      status: c.status, intervalDays: c.interval_days, repetitions: c.repetitions, ease: c.ease,
      options: options.map((o) => o.text),
      receiptId,
    };
  });

  const totalDue = dueReviewCount(db, user.id);
  const learning = db.prepare(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND status = 'learning' AND due_at > ?`).get(user.id, now.toISOString()) as { c: number };
  const upcoming = db.prepare(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND due_at > ?`).get(user.id, now.toISOString()) as { c: number };

  return ok({ cards, totalDue, shown: cards.length, upcoming: upcoming.c, learningQueue: learning.c });
});

interface Body {
  receiptId?: string;
  choiceIndex?: number;
  /** Optional self-assessment for scheduling only — never changes correctness. */
  feedback?: 'easy' | 'hard';
  timeMs?: number;
}

/**
 * POST /api/vocabulary/review → grade a card using its single-use receipt and
 * schedule the next review (SM-2). Correctness is derived from the stored
 * answer index for the options that were actually shown.
 */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  if (!body.receiptId) return fail('شناسهٔ کارت مرور نامعتبر است. صفحه را دوباره باز کن.');
  const outcome = gradeReviewCard(db, {
    userId: user.id,
    receiptId: String(body.receiptId),
    choiceIndex: Number(body.choiceIndex),
    timeMs: Number(body.timeMs || 0),
    feedback: body.feedback === 'easy' || body.feedback === 'hard' ? body.feedback : undefined,
  });
  if (!outcome.ok) return fail(outcome.message, outcome.status);
  return ok(outcome.data);
});
