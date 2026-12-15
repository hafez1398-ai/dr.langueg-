import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/grammar → list of grammar topics with the user's mastery */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const cefr = url.searchParams.get('cefr') || '';
  const category = url.searchParams.get('category') || '';

  const params: unknown[] = [user.id];
  let where = '1=1';
  if (cefr) { where += ' AND g.cefr = ?'; params.push(cefr); }
  if (category) { where += ' AND g.category = ?'; params.push(category); }

  const rows = db
    .prepare(
      `SELECT g.id, g.slug, g.title_en, g.title_fa, g.cefr, g.category, g.summary_fa, g.sort_order,
              COALESCE(ug.mastery, 0) mastery, COALESCE(ug.attempts, 0) attempts, COALESCE(ug.correct, 0) correct, COALESCE(ug.status, 'new') status
       FROM grammar_topics g LEFT JOIN user_grammar ug ON ug.topic_id = g.id AND ug.user_id = ?
       WHERE ${where} ORDER BY g.sort_order`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  const cats = db.prepare(`SELECT DISTINCT category FROM grammar_topics ORDER BY category`).all() as Array<{ category: string }>;
  const items = rows.map((r) => ({
    id: r.id, slug: r.slug, titleEn: r.title_en, titleFa: r.title_fa, cefr: r.cefr, category: r.category, summaryFa: r.summary_fa,
    mastery: r.mastery, attempts: r.attempts, correct: r.correct, status: r.attempts ? r.status : 'new',
  }));
  return ok({ items, categories: cats.map((c) => c.category) });
});
