import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, fail } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withAuth<{ id: string }>(async ({ user, params }) => {
  const db = getDb();
  const course = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(params.id) as Record<string, unknown> | undefined;
  if (!course) return fail('دوره پیدا نشد.', 404);

  const units = db.prepare(`SELECT * FROM units WHERE course_id = ? AND is_published = 1 ORDER BY sort_order`).all(params.id) as Array<Record<string, unknown>>;
  const lessons = db.prepare(`SELECT * FROM lessons WHERE course_id = ? AND is_published = 1 ORDER BY sort_order`).all(params.id) as Array<Record<string, unknown>>;
  const progress = db.prepare(`SELECT lesson_id, status, score FROM lesson_progress WHERE user_id = ?`).all(user.id) as Array<{ lesson_id: string; status: string; score: number }>;
  const map = new Map(progress.map((p) => [p.lesson_id, p]));

  const data = {
    id: course.id, cefr: course.cefr, titleFa: course.title_fa, titleEn: course.title_en, descriptionFa: course.description_fa, color: course.color, icon: course.icon,
    units: units.map((u) => ({
      id: u.id, titleFa: u.title_fa, titleEn: u.title_en, descriptionFa: u.description_fa, icon: u.icon,
      lessons: lessons.filter((l) => l.unit_id === u.id).map((l) => ({
        id: l.id, titleFa: l.title_fa, titleEn: l.title_en, subtitleFa: l.subtitle_fa, type: l.type, estimatedMinutes: l.estimated_minutes, xp: l.xp,
        tags: safeJson<string[]>(String(l.tags_json || '[]'), []), status: map.get(String(l.id))?.status ?? 'not_started', score: map.get(String(l.id))?.score ?? 0,
      })),
    })),
  };
  return ok({ course: data });
});
