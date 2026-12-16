import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { validateSections, sectionKindsInfo } from '@/lib/cms';
import { GRADED_SECTION_KINDS } from '@/lib/cms';

export const runtime = 'nodejs';

/** GET /api/admin/courses → full course tree for management (+ section editor metadata) */
export const GET = withAuth(
  async ({ req }) => {
    const db = getDb();
    const url = new URL(req.url);

    // Single lesson with its sections (for the section editor)
    const lessonId = url.searchParams.get('lessonId');
    if (lessonId) {
      const lesson = db.prepare(`SELECT id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published, is_custom FROM lessons WHERE id = ?`).get(lessonId) as
        | Record<string, unknown>
        | undefined;
      if (!lesson) return fail('درس پیدا نشد.', 404);
      const sections = db.prepare(`SELECT id, sort_order, kind, payload_json FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order, id`).all(lessonId) as Array<Record<string, unknown>>;
      return ok({
        lesson: {
          id: lesson.id, unitId: lesson.unit_id, courseId: lesson.course_id, titleFa: lesson.title_fa, titleEn: lesson.title_en, subtitleFa: lesson.subtitle_fa,
          type: lesson.type, cefr: lesson.cefr, estimatedMinutes: lesson.estimated_minutes, xp: lesson.xp, sortOrder: lesson.sort_order,
          isPublished: Boolean(lesson.is_published), isCustom: Boolean(lesson.is_custom),
        },
        sections: sections.map((s) => ({
          id: s.id, kind: s.kind, sortOrder: s.sort_order,
          // Admin sees answers (this endpoint is admin-only).
          payload: safeJson<Record<string, unknown>>(String(s.payload_json || '{}'), {}),
          graded: GRADED_SECTION_KINDS.includes(String(s.kind) as never),
        })),
        kinds: sectionKindsInfo(),
      });
    }

    const courses = db.prepare(`SELECT * FROM courses ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
    const units = db.prepare(`SELECT * FROM units ORDER BY course_id, sort_order`).all() as Array<Record<string, unknown>>;
    const lessons = db.prepare(`SELECT id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published, is_custom,
      (SELECT COUNT(*) FROM lesson_sections ls WHERE ls.lesson_id = lessons.id) section_count
      FROM lessons ORDER BY unit_id, sort_order`).all() as Array<Record<string, unknown>>;
    return ok({
      courses: courses.map((c) => ({
        id: c.id, cefr: c.cefr, titleFa: c.title_fa, titleEn: c.title_en, descriptionFa: c.description_fa, color: c.color, icon: c.icon,
        sortOrder: c.sort_order, isPublished: Boolean(c.is_published), isCustom: Boolean(c.is_custom),
        units: units.filter((u) => u.course_id === c.id).map((u) => ({
          id: u.id, titleFa: u.title_fa, titleEn: u.title_en, descriptionFa: u.description_fa, icon: u.icon, sortOrder: u.sort_order, isPublished: Boolean(u.is_published),
          lessons: lessons.filter((l) => l.unit_id === u.id).map((l) => ({
            id: l.id, titleFa: l.title_fa, titleEn: l.title_en, subtitleFa: l.subtitle_fa, type: l.type, cefr: l.cefr,
            estimatedMinutes: l.estimated_minutes, xp: l.xp, sortOrder: l.sort_order, isPublished: Boolean(l.is_published),
            isCustom: Boolean(l.is_custom), sectionCount: l.section_count,
          })),
        })),
      })),
    });
  },
  { roles: ['admin'] },
);

interface Body {
  action?:
    | 'update-course' | 'update-unit' | 'update-lesson' | 'toggle-lesson' | 'toggle-unit' | 'toggle-course'
    | 'create-course' | 'create-unit' | 'create-lesson'
    | 'delete-course' | 'delete-unit' | 'delete-lesson'
    | 'update-sections';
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
  /** For update-sections: full ordered section list. */
  sections?: unknown;
  description?: string;
}

/** POST /api/admin/courses → content management actions (courses, units, lessons, sections) */
export const POST = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<Body>(req);
    const now = new Date().toISOString();

    const audit = (action: string, entityId: string | null, meta: Record<string, unknown> = {}) => {
      db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, ?, 'content', ?, ?, ?)`)
        .run(admin.id, action, entityId, JSON.stringify(meta).slice(0, 2000), now);
    };

    switch (body.action) {
      case 'create-course': {
        if (!body.titleFa || !body.cefr) return fail('عنوان فارسی و سطح دوره لازم است.', 400);
        const id = `course-${Date.now().toString(36)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM courses`).get() as { m: number }).m;
        db.prepare(`INSERT INTO courses (id, cefr, title_fa, title_en, description_fa, color, icon, sort_order, is_published, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`)
          .run(id, body.cefr, body.titleFa, body.titleEn || body.titleFa, body.descriptionFa || '', body.color || '#4562f0', body.icon || 'book-open', maxOrder + 1);
        audit('content.course.create', id, { titleFa: body.titleFa });
        return ok({ id });
      }
      case 'update-course': {
        if (!body.id) return fail('شناسهٔ دوره لازم است.');
        db.prepare(`UPDATE courses SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), description_fa = COALESCE(?, description_fa), color = COALESCE(?, color), icon = COALESCE(?, icon), is_custom = 1 WHERE id = ?`)
          .run(body.titleFa ?? null, body.titleEn ?? null, body.descriptionFa ?? null, body.color ?? null, body.icon ?? null, body.id);
        break;
      }
      case 'toggle-course': {
        if (!body.id) return fail('شناسهٔ دوره لازم است.');
        db.prepare(`UPDATE courses SET is_published = CASE WHEN is_published = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(body.id);
        break;
      }
      case 'update-unit': {
        if (!body.id) return fail('شناسهٔ واحد لازم است.');
        db.prepare(`UPDATE units SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), description_fa = COALESCE(?, description_fa), icon = COALESCE(?, icon), is_published = COALESCE(?, is_published), is_custom = 1 WHERE id = ?`)
          .run(body.titleFa ?? null, body.titleEn ?? null, body.descriptionFa ?? null, body.icon ?? null, body.isPublished === undefined ? null : body.isPublished ? 1 : 0, body.id);
        break;
      }
      case 'toggle-unit': {
        if (!body.id) return fail('شناسهٔ واحد لازم است.');
        db.prepare(`UPDATE units SET is_published = CASE WHEN is_published = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(body.id);
        break;
      }
      case 'update-lesson': {
        if (!body.id) return fail('شناسهٔ درس لازم است.');
        db.prepare(`UPDATE lessons SET title_fa = COALESCE(?, title_fa), title_en = COALESCE(?, title_en), subtitle_fa = COALESCE(?, subtitle_fa), type = COALESCE(?, type), cefr = COALESCE(?, cefr), estimated_minutes = COALESCE(?, estimated_minutes), xp = COALESCE(?, xp), is_published = COALESCE(?, is_published), is_custom = 1 WHERE id = ?`)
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
        if (!db.prepare(`SELECT id FROM courses WHERE id = ?`).get(body.courseId)) return fail('دوره پیدا نشد.', 404);
        const id = `${body.courseId}-u${Date.now().toString(36)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM units WHERE course_id = ?`).get(body.courseId) as { m: number }).m;
        db.prepare(`INSERT INTO units (id, course_id, title_fa, title_en, description_fa, icon, sort_order, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`)
          .run(id, body.courseId, body.titleFa, body.titleEn || body.titleFa, body.descriptionFa || '', body.icon || 'book-open', maxOrder + 1);
        audit('content.unit.create', id, { courseId: body.courseId });
        return ok({ id });
      }
      case 'create-lesson': {
        if (!body.unitId || !body.titleFa) return fail('واحد و عنوان درس لازم است.');
        const unit = db.prepare(`SELECT id, course_id FROM units WHERE id = ?`).get(body.unitId) as { id: string; course_id: string } | undefined;
        if (!unit) return fail('واحد پیدا نشد.', 404);
        const courseId = body.courseId || unit.course_id;
        const id = `${body.unitId}-l${Date.now().toString(36)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM lessons WHERE unit_id = ?`).get(body.unitId) as { m: number }).m;
        db.prepare(`INSERT INTO lessons (id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`)
          .run(id, body.unitId, courseId, body.titleFa, body.titleEn || body.titleFa, body.subtitleFa || '', body.type || 'visual', body.cefr || 'A1', Number(body.estimatedMinutes || 8), Number(body.xp || 20), maxOrder + 1);
        // Give the new lesson a minimal info section so it opens correctly.
        db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json) VALUES (?, 0, 'info', ?)`)
          .run(id, JSON.stringify({ titleFa: body.titleFa, bodyFa: 'این درس تازه ایجاد شده است. محتوای بخش‌ها را از ویرایشگر بخش‌ها اضافه کنید.' }));
        audit('content.lesson.create', id, { unitId: body.unitId });
        return ok({ id });
      }
      case 'delete-lesson': {
        if (!body.id) return fail('شناسهٔ درس لازم است.');
        const exists = db.prepare(`SELECT id FROM lessons WHERE id = ?`).get(body.id);
        if (!exists) return fail('درس پیدا نشد.', 404);
        db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`).run(body.id);
        db.prepare(`DELETE FROM lessons WHERE id = ?`).run(body.id);
        break;
      }
      case 'delete-unit': {
        if (!body.id) return fail('شناسهٔ واحد لازم است.');
        const lessons = db.prepare(`SELECT id FROM lessons WHERE unit_id = ?`).all(body.id) as Array<{ id: string }>;
        const tx = db.transaction(() => {
          for (const l of lessons) {
            db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`).run(l.id);
            db.prepare(`DELETE FROM lessons WHERE id = ?`).run(l.id);
          }
          db.prepare(`DELETE FROM units WHERE id = ?`).run(body.id);
        });
        tx();
        break;
      }
      case 'delete-course': {
        if (!body.id) return fail('شناسهٔ دوره لازم است.');
        const units = db.prepare(`SELECT id FROM units WHERE course_id = ?`).all(body.id) as Array<{ id: string }>;
        const tx = db.transaction(() => {
          for (const u of units) {
            const lessons = db.prepare(`SELECT id FROM lessons WHERE unit_id = ?`).all(u.id) as Array<{ id: string }>;
            for (const l of lessons) {
              db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`).run(l.id);
              db.prepare(`DELETE FROM lessons WHERE id = ?`).run(l.id);
            }
            db.prepare(`DELETE FROM units WHERE id = ?`).run(u.id);
          }
          db.prepare(`DELETE FROM courses WHERE id = ?`).run(body.id);
        });
        tx();
        break;
      }
      case 'update-sections': {
        if (!body.id) return fail('شناسهٔ درس لازم است.', 400);
        const lesson = db.prepare(`SELECT id FROM lessons WHERE id = ?`).get(body.id);
        if (!lesson) return fail('درس پیدا نشد.', 404);
        const validated = validateSections(body.sections);
        if (!validated.ok) return fail(validated.error, 400);
        // Rebuilding sections invalidates graded receipts recorded against old
        // section ids. Completed attempts keep their score snapshot, but we
        // only allow this while the lesson has no in-flight attempts, or we
        // simply delete the stored section rows and record the change.
        const tx = db.transaction(() => {
          const keep = validated.sections.some((s) => typeof s.id === 'number');
          if (keep) {
            const existingIds = new Set(
              (db.prepare(`SELECT id FROM lesson_sections WHERE lesson_id = ?`).all(body.id) as Array<{ id: number }>).map((r) => r.id),
            );
            const upd = db.prepare(`UPDATE lesson_sections SET sort_order = ?, kind = ?, payload_json = ?, updated_at = ? WHERE id = ? AND lesson_id = ?`);
            const ins = db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json, updated_at) VALUES (?, ?, ?, ?, ?)`);
            const usedIds = new Set<number>();
            for (const s of validated.sections) {
              const payload = JSON.stringify(s.payload);
              if (s.id && existingIds.has(s.id) && !usedIds.has(s.id)) {
                upd.run(s.sortOrder, s.kind, payload, now, s.id, body.id);
                usedIds.add(s.id);
              } else {
                ins.run(body.id, s.sortOrder, s.kind, payload, now);
              }
            }
            for (const id of existingIds) {
              if (!usedIds.has(id)) db.prepare(`DELETE FROM lesson_sections WHERE id = ? AND lesson_id = ?`).run(id, body.id);
            }
          } else {
            // No stable ids supplied → full replace.
            db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`).run(body.id);
            const ins = db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json, updated_at) VALUES (?, ?, ?, ?, ?)`);
            for (const s of validated.sections) ins.run(body.id, s.sortOrder, s.kind, JSON.stringify(s.payload), now);
          }
          db.prepare(`UPDATE lessons SET is_custom = 1 WHERE id = ?`).run(body.id);
        });
        tx();
        const count = validated.sections.length;
        audit('content.lesson.sections', body.id, { sections: count });
        return ok({ updated: true, sections: count });
      }
      default:
        return fail('عملیات نامعتبر است.');
    }

    audit(`content.${body.action || 'update'}`, body.id || null, { ...body, sections: body.sections ? undefined : undefined });
    return ok({ done: true });
  },
  { roles: ['admin'] },
);
