import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

/**
 * Strip the answer key from graded sections before sending a lesson to the
 * learner. Correctness is decided by `POST /api/lessons/[id]/grade`, which
 * returns the canonical answer together with the verdict — so the browser
 * never holds the answer sheet in advance.
 */
function publicPayload(kind: string, payload: Record<string, unknown>): Record<string, unknown> {
  if (kind === 'image_choose' || kind === 'listen_choose' || kind === 'fill_blank') {
    const rest = { ...payload };
    delete rest.answerIndex;
    return rest;
  }
  if (kind === 'build_sentence') {
    const rest = { ...payload };
    delete rest.answer;
    return rest;
  }
  return payload;
}

/** GET lesson by id → lesson metadata + sections + progress */
export const GET = withAuth<{ id: string }>(async ({ user, params }) => {
  const db = getDb();
  const lesson = db.prepare(`SELECT l.*, u.title_fa unit_title_fa, u.title_en unit_title_en FROM lessons l JOIN units u ON u.id = l.unit_id WHERE l.id = ? AND l.is_published = 1`).get(params.id) as Record<string, unknown> | undefined;
  if (!lesson) return fail('درس پیدا نشد.', 404);

  const sections = db.prepare(`SELECT id, sort_order, kind, payload_json FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order, id`).all(params.id) as Array<{ id: number; sort_order: number; kind: string; payload_json: string }>;
  const progress = db.prepare(`SELECT status, progress, score, attempts FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(user.id, params.id) as { status: string; progress: number; score: number; attempts: number } | undefined;

  return ok({
    lesson: {
      id: lesson.id, unitId: lesson.unit_id, courseId: lesson.course_id, titleFa: lesson.title_fa, titleEn: lesson.title_en, subtitleFa: lesson.subtitle_fa,
      type: lesson.type, cefr: lesson.cefr, estimatedMinutes: lesson.estimated_minutes, xp: lesson.xp, tags: safeJson<string[]>(String(lesson.tags_json || '[]'), []),
      unitTitleFa: lesson.unit_title_fa, unitTitleEn: lesson.unit_title_en,
    },
    sections: sections.map((s) => ({ id: s.id, kind: s.kind, sortOrder: s.sort_order, payload: publicPayload(s.kind, safeJson<Record<string, unknown>>(s.payload_json, {})) })),
    progress: progress ?? null,
  });
});
