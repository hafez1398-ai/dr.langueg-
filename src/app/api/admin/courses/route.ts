import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/admin/courses → full course tree for management */
export const GET = withAuth(
  async () => {
    const db = getDb();
    const courses = db.prepare(`SELECT * FROM courses ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
    const units = db.prepare(`SELECT * FROM units ORDER BY course_id, sort_order`).all() as Array<Record<string, unknown>>;
    const lessons = db.prepare(`SELECT id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published FROM lessons ORDER BY unit_id, sort_order`).all() as Array<Record<string, unknown>>;
    return ok({
      courses: courses.map((c) => ({
        id: c.id, cefr: c.cefr, titleFa: c.title_fa, titleEn: c.title_en, descriptionFa: c.description_fa, color: c.color, icon: c.icon,
        sortOrder: c.sort_order, isPublished: Boolean(c.is_published),
        units: units.filter((u) => u.course_id === c.id).map((u) => ({
          id: u.id, titleFa: u.title_fa, titleEn: u.title_en, descriptionFa: u.description_fa, icon: u.icon, sortOrder: u.sort_order, isPublished: Boolean(u.is_published),
          lessons: lessons.filter((l) => l.unit_id === u.id).map((l) => ({
            id: l.id, titleFa: l.title_fa, titleEn: l.title_en, subtitleFa: l.subtitle_fa, type: l.type, cefr: l.cefr,
            estimatedMinutes: l.estimated_minutes, xp: l.xp, sortOrder: l.sort_order, isPublished: Boolean(l.is_published),
          })),
        })),
      })),
    });
  },
  { roles: ['admin'] },
);

interface Body {
  action?: 'update-course' | 'update-unit' | 'update-lesson' | 'toggle-lesson' | 'create-unit' | 'create-lesson' | 'delete-lesson';
  id?: string;
  titleFa?: string;
  titleEn?: string;
  descriptionFa?: string;
  subtitleFa?: string;
  color?: string;
  icon?: string;
  type?: string;
  cefr?: string;
  estimatedMinutes?: number;
  xp?: number;
  unitId?: string;
  courseId?: string;
  isPublished?: boolean;
}

/** POST /api/admin/courses → content management actions */
export const POST = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<Body>(req);
    const now = new Date().toISOString();

    switch (body.action) {
      case 'update-course': {
        if (!body.id) return fail('شناسهٔ دوره لازم است.');
        db.prepare(`UPDATE courses SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), description_fa = COALESCE(?, description_fa), color = COALESCE(?, color), icon = COALESCE(?, icon) WHERE id = ?`)
          .run(body.titleFa ?? null, body.titleEn ?? null, body.descriptionFa ?? null, body.color ?? null, body.icon ?? null, body.id);
        break;
      }
      case 'update-unit': {
        if (!body.id) return fail('شناسهٔ واحد لازم است.');
        db.prepare(`UPDATE units SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), description_fa = COALESCE(?, description_fa), icon = COALESCE(?, icon), is_published = COALESCE(?, is_published) WHERE id = ?`)
          .run(body.titleFa ?? null, body.titleEn ?? null, body.descriptionFa ?? null, body.icon ?? null, body.isPublished === undefined ? null : body.isPublished ? 1 : 0, body.id);
        break;
      }
      case 'update-lesson': {
        if (!body.id) return fail('شناسهٔ درس لازم است.');
        db.prepare(`UPDATE lessons SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), subtitle_fa = COALESCE(?, subtitle_fa), type = COALESCE(?, type), cefr = COALESCE(?, cefr), estimated_minutes = COALESCE(?, estimated_minutes), xp = COALESCE(?, xp), is_published = COALESCE(?, is_published) WHERE id = ?`)
          .run(body.titleFa ?? null, body.titleEn ?? null, body.subtitleFa ?? null, body.type ?? null, body.cefr ?? null, body.estimatedMinutes ?? null, body.xp ?? null, body.isPublished === undefined ? null : body.isPublished ? 1 : 0, body.id);
        break;
      }
      case 'toggle-lesson': {
        if (!body.id) return fail('شناسهٔ درس لازم است.');
        db.prepare(`UPDATE lessons SET is_published = CASE WHEN is_published = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(body.id);
        break;
      }
      case 'create-unit': {
        if (!body.courseId || !body.titleFa) return fail('دوره و عنوان واحد لازم است.');
        const id = `${body.courseId}-u${Date.now().toString(36)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM units WHERE course_id = ?`).get(body.courseId) as { m: number }).m;
        db.prepare(`INSERT INTO units (id, course_id, title_fa, title_en, description_fa, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(id, body.courseId, body.titleFa, body.titleEn || body.titleFa, body.descriptionFa || '', body.icon || 'book-open', maxOrder + 1);
        break;
      }
      case 'create-lesson': {
        if (!body.unitId || !body.titleFa || !body.courseId) return fail('واحد، دوره و عنوان درس لازم است.');
        const id = `${body.unitId}-l${Date.now().toString(36)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM lessons WHERE unit_id = ?`).get(body.unitId) as { m: number }).m;
        db.prepare(`INSERT INTO lessons (id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
          .run(id, body.unitId, body.courseId, body.titleFa, body.titleEn || body.titleFa, body.subtitleFa || '', body.type || 'visual', body.cefr || 'A1', Number(body.estimatedMinutes || 8), Number(body.xp || 20), maxOrder + 1);
        // give the new lesson a minimal section so it opens correctly
        db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json) VALUES (?, 0, 'info', ?)`).run(id, JSON.stringify({ titleFa: body.titleFa, bodyFa: 'این درس تازه ایجاد شده است. محتوای بخش‌ها را از مدیریت محتوا اضافه کنید.' }));
        break;
      }
      case 'delete-lesson': {
        if (!body.id) return fail('شناسهٔ درس لازم است.');
        db.prepare(`DELETE FROM lessons WHERE id = ?`).run(body.id);
        break;
      }
      default:
        return fail('عملیات نامعتبر است.');
    }

    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, ?, 'content', ?, ?, ?)`).run(admin.id, body.action || 'content.update', body.id || null, JSON.stringify(body), now);
    return ok({ done: true });
  },
  { roles: ['admin'] },
);
