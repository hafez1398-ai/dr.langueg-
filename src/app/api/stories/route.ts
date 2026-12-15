import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/stories → list with user's progress */
export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.id, s.title_en, s.title_fa, s.level, s.summary_fa, s.cover_key, s.xp, s.estimated_minutes,
              COALESCE(sp.status, 'not_started') status, COALESCE(sp.quiz_score, 0) quiz_score
       FROM stories s LEFT JOIN story_progress sp ON sp.story_id = s.id AND sp.user_id = ?
       WHERE s.is_published = 1 ORDER BY s.sort_order`,
    )
    .all(user.id) as Array<Record<string, unknown>>;
  return ok({
    stories: rows.map((s) => ({
      id: s.id, titleEn: s.title_en, titleFa: s.title_fa, level: s.level, summaryFa: s.summary_fa, coverKey: s.cover_key,
      xp: s.xp, estimatedMinutes: s.estimated_minutes, status: s.status, quizScore: s.quiz_score,
    })),
  });
});
