import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET lesson by id → lesson metadata + sections + progress */
export const GET = withAuth<{ id: string }>(async ({ user, params }) => {
  const db = getDb();
  const lesson = db.prepare(`SELECT l.*, u.title_fa unit_title_fa, u.title_en unit_title_en FROM lessons l JOIN units u ON u.id = l.unit_id WHERE l.id = ? AND l.is_published = 1`).get(params.id) as Record<string, unknown> | undefined;
  if (!lesson) return fail('درس پیدا نشد.', 404);

  const sections = db.prepare(`SELECT id, sort_order, kind, payload_json FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order`).all(params.id) as Array<{ id: number; sort_order: number; kind: string; payload_json: string }>;
  const progress = db.prepare(`SELECT status, progress, score, attempts FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(user.id, params.id) as { status: string; progress: number; score: number; attempts: number } | undefined;

  return ok({
    lesson: {
      id: lesson.id, unitId: lesson.unit_id, courseId: lesson.course_id, titleFa: lesson.title_fa, titleEn: lesson.title_en, subtitleFa: lesson.subtitle_fa,
      type: lesson.type, cefr: lesson.cefr, estimatedMinutes: lesson.estimated_minutes, xp: lesson.xp, tags: safeJson<string[]>(String(lesson.tags_json || '[]'), []),
      unitTitleFa: lesson.unit_title_fa, unitTitleEn: lesson.unit_title_en,
    },
    sections: sections.map((s) => ({ id: s.id, kind: s.kind, sortOrder: s.sort_order, payload: safeJson<Record<string, unknown>>(s.payload_json, {}) })),
    progress: progress ?? null,
  });
});
