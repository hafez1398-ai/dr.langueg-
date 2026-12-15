import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/grammar/[slug] → topic content + questions (without answers) + user's mastery */
export const GET = withAuth<{ slug: string }>(async ({ user, params }) => {
  const db = getDb();
  const t = db.prepare(`SELECT * FROM grammar_topics WHERE slug = ?`).get(params.slug) as Record<string, unknown> | undefined;
  if (!t) return fail('موضوع گرامری پیدا نشد.', 404);

  const questions = db.prepare(`SELECT id, prompt, prompt_fa, options_json, explanation_fa FROM questions WHERE topic_id = ? AND source = 'practice' ORDER BY sort_order`).all(t.id) as Array<Record<string, unknown>>;
  const ug = db.prepare(`SELECT mastery, attempts, correct, status FROM user_grammar WHERE user_id = ? AND topic_id = ?`).get(user.id, t.id) as Record<string, unknown> | undefined;

  return ok({
    topic: {
      id: t.id, slug: t.slug, titleEn: t.title_en, titleFa: t.title_fa, cefr: t.cefr, category: t.category,
      summaryFa: t.summary_fa, explanationFa: t.explanation_fa,
      rules: safeJson<string[]>(String(t.rules_json || '[]'), []),
      examples: safeJson<Array<{ en: string; fa: string }>>(String(t.examples_json || '[]'), []),
      commonErrors: safeJson<Array<{ wrong: string; right: string; whyFa: string }>>(String(t.common_errors_json || '[]'), []),
    },
    questions: questions.map((q) => ({ id: q.id, prompt: q.prompt, promptFa: q.prompt_fa, options: safeJson<string[]>(String(q.options_json || '[]'), []) })),
    progress: ug ?? { mastery: 0, attempts: 0, correct: 0, status: 'new' },
  });
});
