import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { PRONUNCIATION_SOUNDS } from '@/content/pronunciation';

export const runtime = 'nodejs';

/** GET /api/pronunciation → items grouped/filtered with the learner's best scores */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const category = url.searchParams.get('category') || '';
  const params: unknown[] = [user.id];
  let where = '1=1';
  if (category) { where += ' AND p.category = ?'; params.push(category); }

  const rows = db
    .prepare(
      `SELECT p.*, COALESCE(up.best_score, 0) best_score, COALESCE(up.attempts, 0) user_attempts
       FROM pronunciation_items p LEFT JOIN user_pronunciation up ON up.item_id = p.id AND up.user_id = ?
       WHERE ${where} ORDER BY p.sort_order`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  const categories = db.prepare(`SELECT DISTINCT category FROM pronunciation_items ORDER BY category`).all() as Array<{ category: string }>;
  return ok({
    items: rows.map((r) => ({
      id: r.id, sound: r.sound, category: r.category, word: r.word, ipa: r.ipa, sentenceEn: r.sentence_en, sentenceFa: r.sentence_fa,
      tipFa: r.tip_fa, level: r.level, contrastWord: r.contrast_word, contrastIpa: r.contrast_ipa, bestScore: r.best_score, attempts: r.user_attempts,
    })),
    categories: categories.map((c) => c.category),
    guides: PRONUNCIATION_SOUNDS,
  });
});
