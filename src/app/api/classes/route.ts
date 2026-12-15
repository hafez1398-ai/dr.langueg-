import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/classes → the learner's classes + assignments + pending count */
export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const classes = db
    .prepare(
      `SELECT c.id, c.name, c.description, c.level, c.invite_code, u.name teacher_name
       FROM class_members cm JOIN classes c ON c.id = cm.class_id LEFT JOIN users u ON u.id = c.teacher_id WHERE cm.user_id = ?`,
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const assignments = db
    .prepare(
      `SELECT a.id, a.class_id, a.lesson_id, a.title, a.description, a.due_date, c.name class_name, l.title_fa lesson_title,
              COALESCE(s.status, 'pending') status, s.completed_at
       FROM assignments a JOIN classes c ON c.id = a.class_id
       JOIN class_members cm ON cm.class_id = a.class_id AND cm.user_id = ?
       LEFT JOIN lessons l ON l.id = a.lesson_id
       LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.user_id = ?
       ORDER BY a.created_at DESC`,
    )
    .all(user.id, user.id) as Array<Record<string, unknown>>;

  // Auto-complete pending assignments whose lesson is completed
  const completedLessons = new Set(
    (db.prepare(`SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND status = 'completed'`).all(user.id) as Array<{ lesson_id: string }>).map((r) => r.lesson_id),
  );
  const upd = db.prepare(`UPDATE assignment_submissions SET status = 'completed', completed_at = ? WHERE assignment_id = ? AND user_id = ? AND status = 'pending'`);
  for (const a of assignments) {
    if (a.status === 'pending' && a.lesson_id && completedLessons.has(String(a.lesson_id))) {
      upd.run(new Date().toISOString(), a.id, user.id);
      a.status = 'completed';
    }
  }

  return ok({
    classes: classes.map((c) => ({ id: c.id, name: c.name, description: c.description, level: c.level, inviteCode: c.invite_code, teacherName: c.teacher_name })),
    assignments: assignments.map((a) => ({
      id: a.id, classId: a.class_id, lessonId: a.lesson_id, title: a.title, description: a.description, dueDate: a.due_date,
      className: a.class_name, lessonTitle: a.lesson_title, status: a.status, completedAt: a.completed_at,
    })),
  });
});

/** POST /api/classes → join a class with invite code */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<{ inviteCode?: string }>(req);
  const code = (body.inviteCode || '').trim().toUpperCase();
  if (!code) return fail('کد دعوت را وارد کن.');
  const cls = db.prepare(`SELECT id, name FROM classes WHERE upper(invite_code) = ?`).get(code) as { id: number; name: string } | undefined;
  if (!cls) return fail('کد دعوت نادرست است.', 404);
  const exists = db.prepare(`SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?`).get(cls.id, user.id);
  if (exists) return fail('تو از قبل عضو این کلاس هستی.');
  db.prepare(`INSERT INTO class_members (class_id, user_id) VALUES (?, ?)`).run(cls.id, user.id);
  // create pending submissions for existing assignments
  const asgs = db.prepare(`SELECT id FROM assignments WHERE class_id = ?`).all(cls.id) as Array<{ id: number }>;
  const ins = db.prepare(`INSERT OR IGNORE INTO assignment_submissions (assignment_id, user_id, status) VALUES (?, ?, 'pending')`);
  for (const a of asgs) ins.run(a.id, user.id);
  return ok({ joined: true, className: cls.name });
});
