import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/stories/[id] → full story content + questions (answers hidden) + progress */
export const GET = withAuth<{ id: string }>(async ({ user, params }) => {
  const db = getDb();
  const s = db.prepare(`SELECT * FROM stories WHERE id = ? AND is_published = 1`).get(params.id) as Record<string, unknown> | undefined;
  if (!s) return fail('داستان پیدا نشد.', 404);
  const prog = db.prepare(`SELECT status, progress, quiz_score FROM story_progress WHERE user_id = ? AND story_id = ?`).get(user.id, params.id) as
    | { status: string; progress: number; quiz_score: number }
    | undefined;

  const questions = safeJson<Array<{ prompt: string; options: string[]; answerIndex: number; explanationFa: string }>>(String(s.questions_json || '[]'), []);
  return ok({
    story: {
      id: s.id, titleEn: s.title_en, titleFa: s.title_fa, level: s.level, summaryFa: s.summary_fa, coverKey: s.cover_key,
      paragraphs: safeJson<Array<{ en: string; fa: string }>>(String(s.body_json || '[]'), []),
      vocab: safeJson<Array<{ word: string; meaningFa: string }>>(String(s.vocab_json || '[]'), []),
      xp: s.xp, estimatedMinutes: s.estimated_minutes,
    },
    questions: questions.map((q) => ({ prompt: q.prompt, options: q.options })),
    progress: prog ?? { status: 'not_started', progress: 0, quizScore: 0 },
  });
});
