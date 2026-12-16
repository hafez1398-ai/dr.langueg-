import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** GET /api/admin/notifications → recent broadcasts (admin-created `kind = 'admin'` notifications) */
export const GET = withAuth(
  async () => {
    const db = getDb();
    // Group broadcasts by title+body+minute to show one row per send.
    const rows = db
      .prepare(
        `SELECT title_fa, body_fa, substr(created_at, 1, 16) sent_minute, COUNT(*) recipients, MAX(created_at) created_at
         FROM notifications WHERE kind = 'admin'
         GROUP BY title_fa, body_fa, substr(created_at, 1, 16)
         ORDER BY MAX(created_at) DESC LIMIT 30`,
      )
      .all() as Array<Record<string, unknown>>;
    const totalUsers = (db.prepare(`SELECT COUNT(*) c FROM users WHERE status = 'active'`).get() as { c: number }).c;
    return ok({
      broadcasts: rows.map((r) => ({ titleFa: r.title_fa, bodyFa: r.body_fa, recipients: r.recipients, createdAt: r.created_at })),
      totalUsers,
    });
  },
  { roles: ['admin'] },
);

interface Body {
  titleFa?: string;
  bodyFa?: string;
  /** all (default) | students | teachers | userIds[] */
  audience?: 'all' | 'students' | 'teachers' | number[];
}

/** POST /api/admin/notifications → broadcast an in-app notification */
export const POST = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<Body>(req);
    const titleFa = String(body.titleFa || '').trim();
    const textFa = String(body.bodyFa || '').trim();
    if (titleFa.length < 2 || titleFa.length > 120) return fail('عنوان اعلان الزامی است (۲ تا ۱۲۰ کاراکتر).', 400);
    if (textFa.length < 2 || textFa.length > 600) return fail('متن اعلان الزامی است (۲ تا ۶۰۰ کاراکتر).', 400);

    let recipients: Array<{ id: number }> = [];
    const audience = body.audience ?? 'all';
    if (Array.isArray(audience)) {
      const ids = audience.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 500);
      if (!ids.length) return fail('هیچ گیرنده‌ای انتخاب نشده است.', 400);
      recipients = db.prepare(`SELECT id FROM users WHERE status = 'active' AND id IN (${ids.map(() => '?').join(',')})`).all(...ids) as Array<{ id: number }>;
    } else if (audience === 'students') {
      recipients = db.prepare(`SELECT id FROM users WHERE status = 'active' AND role = 'student'`).all() as Array<{ id: number }>;
    } else if (audience === 'teachers') {
      recipients = db.prepare(`SELECT id FROM users WHERE status = 'active' AND role = 'teacher'`).all() as Array<{ id: number }>;
    } else {
      recipients = db.prepare(`SELECT id FROM users WHERE status = 'active'`).all() as Array<{ id: number }>;
    }
    if (!recipients.length) return fail('گیرنده‌ای برای ارسال پیدا نشد.', 400);

    const ins = db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'admin')`);
    const tx = db.transaction(() => {
      for (const r of recipients) ins.run(r.id, titleFa, textFa);
    });
    tx();
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, 'notifications.broadcast', 'notification', NULL, ?, ?)`).run(
      admin.id, JSON.stringify({ titleFa, count: recipients.length, audience: Array.isArray(audience) ? 'selected' : audience }), now,
    );
    return ok({ sent: recipients.length });
  },
  { roles: ['admin'] },
);
