import { getDb } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/admin/users?q=&role=&status=&page= */
export const GET = withAuth(
  async ({ req }) => {
    const db = getDb();
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const role = url.searchParams.get('role') || '';
    const status = url.searchParams.get('status') || '';
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = 12;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    if (q) { where.push('(lower(name) LIKE ? OR lower(email) LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (role) { where.push('role = ?'); params.push(role); }
    if (status) { where.push('status = ?'); params.push(status); }
    const whereSql = where.join(' AND ');

    const total = (db.prepare(`SELECT COUNT(*) c FROM users WHERE ${whereSql}`).get(...params) as { c: number }).c;
    const rows = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, u.level, u.plan, u.status, u.xp, u.streak, u.avatar_color, u.created_at, u.daily_goal_minutes,
                (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') completed_lessons,
                (SELECT COUNT(*) FROM user_vocabulary uv WHERE uv.user_id = u.id) vocab_count
         FROM users u WHERE ${whereSql.replace(/(\b(role|status)\b)/g, 'u.$1')} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;

    return ok({
      users: rows.map((u) => ({
        id: u.id, name: u.name, email: u.email, role: u.role, level: u.level, plan: u.plan, status: u.status, xp: u.xp, streak: u.streak,
        avatarColor: u.avatar_color, createdAt: u.created_at, completedLessons: u.completed_lessons, vocabCount: u.vocab_count,
        dailyGoalMinutes: u.daily_goal_minutes,
      })),
      total, page, pages: Math.max(1, Math.ceil(total / pageSize)), pageSize,
    });
  },
  { roles: ['admin'] },
);
