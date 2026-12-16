import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

interface Body {
  vocabId?: number;
  word?: string;
}

/** Add a vocabulary item to the learner's spaced-repetition queue. */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  let vocabId = Number(body.vocabId || 0);
  if (!vocabId && body.word) {
    const row = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?)`).get(body.word.trim()) as { id: number } | undefined;
    if (row) vocabId = row.id;
  }
  if (!vocabId) return fail('واژه پیدا نشد.', 404);
  const vocab = db.prepare(`SELECT id, word, meaning_fa FROM vocabulary WHERE id = ?`).get(vocabId) as { id: number; word: string; meaning_fa: string } | undefined;
  if (!vocab) return fail('واژه پیدا نشد.', 404);

  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT status FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?`).get(user.id, vocabId) as { status: string } | undefined;
  if (existing) {
    // resetting a card puts it back in today's queue
    db.prepare(`UPDATE user_vocabulary SET due_at = ? WHERE user_id = ? AND vocab_id = ?`).run(now, user.id, vocabId);
    return ok({ added: false, alreadyExists: true, word: vocab.word });
  }
  db.prepare(`INSERT INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at, created_at) VALUES (?, ?, 'learning', 2.5, 0, 0, 0, ?, ?)`).run(user.id, vocabId, now, now);
  // Merely adding a word to the review queue is not proof of mastery — skill
  // evidence is recorded when the word is actually reviewed (vocabulary/review).
  return ok({ added: true, word: vocab.word, meaningFa: vocab.meaning_fa });
});
