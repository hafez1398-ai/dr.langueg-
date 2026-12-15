import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/vocabulary?level=&category=&q=&page=&mine=&status= */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const level = url.searchParams.get('level') || '';
  const category = url.searchParams.get('category') || '';
  const q = (url.searchParams.get('q') || '').trim();
  const mine = url.searchParams.get('mine') === '1';
  const status = url.searchParams.get('status') || '';
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const pageSize = Math.min(60, Math.max(6, Number(url.searchParams.get('pageSize') || 24)));

  const where: string[] = ['1=1'];
  const params: unknown[] = [];
  if (level) { where.push('v.level = ?'); params.push(level); }
  if (category) { where.push('v.category = ?'); params.push(category); }
  if (q) { where.push('(lower(v.word) LIKE ? OR v.meaning_fa LIKE ?)'); params.push(`%${q.toLowerCase()}%`, `%${q}%`); }
  if (mine) where.push('uv.vocab_id IS NOT NULL');
  if (status) { where.push('uv.status = ?'); params.push(status); }

  const baseFrom = `FROM vocabulary v LEFT JOIN user_vocabulary uv ON uv.vocab_id = v.id AND uv.user_id = ?`;
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const allParams = [user.id, ...params];

  const total = (db.prepare(`SELECT COUNT(*) c ${baseFrom} ${whereSql}`).get(...allParams) as { c: number }).c;
  const rows = db
    .prepare(
      `SELECT v.*, uv.status u_status, uv.due_at u_due, uv.correct_count u_correct, uv.wrong_count u_wrong, uv.repetitions u_reps, uv.ease u_ease
       ${baseFrom} ${whereSql}
       ORDER BY v.level, v.id LIMIT ? OFFSET ?`,
    )
    .all(...allParams, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;

  const items = rows.map((v) => ({
    id: v.id, word: v.word, ipa: v.ipa, meaningFa: v.meaning_fa, definitionEn: v.definition_en, partOfSpeech: v.part_of_speech,
    exampleEn: v.example_en, exampleFa: v.example_fa, level: v.level, category: v.category, imageKey: v.image_key,
    synonyms: safeJson<string[]>(String(v.synonyms_json || '[]'), []), antonyms: safeJson<string[]>(String(v.antonyms_json || '[]'), []),
    family: safeJson<string[]>(String(v.family_json || '[]'), []),
    status: v.u_status ?? null, dueAt: v.u_due ?? null, correctCount: v.u_correct ?? 0, wrongCount: v.u_wrong ?? 0,
  }));

  const categories = db.prepare(`SELECT DISTINCT category FROM vocabulary ORDER BY category`).all() as Array<{ category: string }>;

  return ok({ items, total, page, pageSize, pages: Math.ceil(total / pageSize), categories: categories.map((c) => c.category) });
});
