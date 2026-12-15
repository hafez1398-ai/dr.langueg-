import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/teacher → classes taught by this teacher + members' progress */
export const GET = withAuth(
  async ({ user }) => {
    const db = getDb();
    const isAdmin = user.role === 'admin';
    const classes = db
      .prepare(`SELECT c.*, (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = c.id) members FROM classes c WHERE ${isAdmin ? '1=1' : 'c.teacher_id = ?'} ORDER BY c.created_at DESC`)
      .all(...(isAdmin ? [] : [user.id])) as Array<Record<string, unknown>>;

    const data = classes.map((c) => {
      const members = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.level, u.xp, u.streak, u.avatar_color,
                  (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') completed_lessons,
                  (SELECT ROUND(AVG(score),0) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') avg_score,
                  (SELECT COALESCE(SUM(minutes),0) FROM activity_log a WHERE a.user_id = u.id AND a.day >= date('now','-7 day')) week_minutes
           FROM class_members cm JOIN users u ON u.id = cm.user_id WHERE cm.class_id = ? ORDER BY u.name`,
        )
        .all(c.id) as Array<Record<string, unknown>>;
      return {
        id: c.id, name: c.name, description: c.description, level: c.level, inviteCode: c.invite_code, membersCount: c.members,
        members: members.map((m) => ({ id: m.id, name: m.name, email: m.email, level: m.level, xp: m.xp, streak: m.streak, avatarColor: m.avatar_color, completedLessons: m.completed_lessons, avgScore: m.avg_score ?? 0, weekMinutes: m.week_minutes })),
      };
    });

    const lessons = db.prepare(`SELECT id, title_fa, title_en, cefr, type FROM lessons WHERE is_published = 1 ORDER BY cefr, sort_order LIMIT 200`).all() as Array<Record<string, unknown>>;
    return ok({
      classes: data,
      lessons: lessons.map((l) => ({ id: l.id, titleFa: l.title_fa, titleEn: l.title_en, cefr: l.cefr, type: l.type })),
    });
  },
  { roles: ['teacher', 'admin'] },
);
