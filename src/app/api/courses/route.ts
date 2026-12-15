import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const courses = db.prepare(`SELECT * FROM courses WHERE is_published = 1 ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
  const lessons = db.prepare(`SELECT id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, tags_json FROM lessons WHERE is_published = 1 ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
  const units = db.prepare(`SELECT * FROM units WHERE is_published = 1 ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
  const progress = db.prepare(`SELECT lesson_id, status, score, progress FROM lesson_progress WHERE user_id = ?`).all(user.id) as Array<{ lesson_id: string; status: string; score: number; progress: number }>;
  const progMap = new Map(progress.map((p) => [p.lesson_id, p]));

  const data = courses.map((c) => {
    const cUnits = units
      .filter((u) => u.course_id === c.id)
      .map((u) => {
        const uLessons = lessons
          .filter((l) => l.unit_id === u.id)
          .map((l) => {
            const p = progMap.get(String(l.id));
            return {
              id: l.id, titleFa: l.title_fa, titleEn: l.title_en, subtitleFa: l.subtitle_fa, type: l.type,
              estimatedMinutes: l.estimated_minutes, xp: l.xp, tags: safeJson<string[]>(String(l.tags_json || '[]'), []),
              status: p?.status ?? 'not_started', score: p?.score ?? 0,
            };
          });
        const completed = uLessons.filter((l) => l.status === 'completed').length;
        return { id: u.id, titleFa: u.title_fa, titleEn: u.title_en, descriptionFa: u.description_fa, icon: u.icon, lessons: uLessons, completedCount: completed, totalCount: uLessons.length };
      });
    const all = cUnits.flatMap((u) => u.lessons);
    const completedCount = all.filter((l) => l.status === 'completed').length;
    return {
      id: c.id, cefr: c.cefr, titleFa: c.title_fa, titleEn: c.title_en, descriptionFa: c.description_fa,
      color: c.color, icon: c.icon, units: cUnits, totalLessons: all.length, completedCount,
      progressPercent: all.length ? Math.round((completedCount / all.length) * 100) : 0,
      isCurrent: c.cefr === user.level,
    };
  });

  return ok({ courses: data, currentLevel: user.level });
});
