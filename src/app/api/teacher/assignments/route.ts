import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/teacher/assignments → assignments for the teacher's classes */
export const GET = withAuth(
  async ({ user }) => {
    const db = getDb();
    const isAdmin = user.role === 'admin';
    const rows = db
      .prepare(
        `SELECT a.id, a.class_id, a.lesson_id, a.title, a.description, a.due_date, a.created_at, c.name class_name, l.title_fa lesson_title,
                (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) total,
                (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id AND s.status = 'completed') completed
         FROM assignments a JOIN classes c ON c.id = a.class_id LEFT JOIN lessons l ON l.id = a.lesson_id
         WHERE ${isAdmin ? '1=1' : 'c.teacher_id = ?'} ORDER BY a.created_at DESC`,
      )
      .all(...(isAdmin ? [] : [user.id])) as Array<Record<string, unknown>>;
    return ok({
      assignments: rows.map((a) => ({
        id: a.id, classId: a.class_id, lessonId: a.lesson_id, title: a.title, description: a.description, dueDate: a.due_date,
        createdAt: a.created_at, className: a.class_name, lessonTitle: a.lesson_title, total: a.total, completed: a.completed,
      })),
    });
  },
  { roles: ['teacher', 'admin'] },
);

/** POST /api/teacher/assignments → create a lesson assignment for a class */
export const POST = withAuth(
  async ({ user, req }) => {
    const db = getDb();
    const body = await readJson<{ classId?: number; lessonId?: string; title?: string; description?: string; dueDate?: string }>(req);
    if (!body.classId || !body.title) return fail('کلاس و عنوان تمرین الزامی است.');
    const cls = db.prepare(`SELECT id, teacher_id FROM classes WHERE id = ?`).get(body.classId) as { id: number; teacher_id: number | null } | undefined;
    if (!cls) return fail('کلاس پیدا نشد.', 404);
    if (user.role !== 'admin' && cls.teacher_id !== user.id) return fail('این کلاس متعلق به شما نیست.', 403);

    const info = db.prepare(`INSERT INTO assignments (class_id, lesson_id, title, description, due_date) VALUES (?, ?, ?, ?, ?)`).run(
      body.classId, body.lessonId || null, body.title.trim().slice(0, 120), (body.description || '').slice(0, 500), body.dueDate || null,
    );
    // pre-create pending submissions + notify every member so the new
    // assignment shows up in their notifications bell.
    const members = db.prepare(`SELECT user_id FROM class_members WHERE class_id = ?`).all(body.classId) as Array<{ user_id: number }>;
    const ins = db.prepare(`INSERT OR IGNORE INTO assignment_submissions (assignment_id, user_id, status) VALUES (?, ?, 'pending')`);
    const notif = db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'assignment')`);
    const dueTxt = body.dueDate ? ` — مهلت: ${String(body.dueDate).slice(0, 10)}` : '';
    const tx = db.transaction(() => {
      for (const m of members) {
        ins.run(info.lastInsertRowid, m.user_id);
        notif.run(m.user_id, `تکلیف جدید: ${body.title!.trim().slice(0, 80)}`, `${(body.description || '').slice(0, 300)}${dueTxt}`.trim());
      }
    });
    tx();
    return ok({ id: Number(info.lastInsertRowid), notified: members.length });
  },
  { roles: ['teacher', 'admin'] },
);
