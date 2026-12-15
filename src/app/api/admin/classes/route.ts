import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/admin/classes → all classes (admin) */
export const GET = withAuth(
  async () => {
    const db = getDb();
    const classes = db
      .prepare(
        `SELECT c.*, u.name teacher_name,
           (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = c.id) members,
           (SELECT COUNT(*) FROM assignments a WHERE a.class_id = c.id) assignments
         FROM classes c LEFT JOIN users u ON u.id = c.teacher_id ORDER BY c.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;
    const teachers = db.prepare(`SELECT id, name, email FROM users WHERE role IN ('teacher','admin') ORDER BY name`).all() as Array<Record<string, unknown>>;
    return ok({
      classes: classes.map((c) => ({ id: c.id, name: c.name, description: c.description, level: c.level, teacherId: c.teacher_id, teacherName: c.teacher_name, inviteCode: c.invite_code, members: c.members, assignments: c.assignments, createdAt: c.created_at })),
      teachers,
    });
  },
  { roles: ['admin'] },
);

/** POST /api/admin/classes → create a class and assign a teacher */
export const POST = withAuth(
  async ({ req }) => {
    const db = getDb();
    const body = await readJson<{ name?: string; description?: string; level?: string; teacherId?: number }>(req);
    if (!body.name || body.name.trim().length < 2) return fail('نام کلاس لازم است.');
    const code = `LINGUA-${(body.level || 'A1').toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const info = db.prepare(`INSERT INTO classes (name, description, level, teacher_id, invite_code) VALUES (?, ?, ?, ?, ?)`).run(
      body.name.trim(), (body.description || '').slice(0, 300), body.level || 'A1', body.teacherId || null, code,
    );
    return ok({ id: Number(info.lastInsertRowid), inviteCode: code });
  },
  { roles: ['admin'] },
);
