import { getDb } from '@/lib/db';
import { withAuth, ok, readJson } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const rows = db.prepare(`SELECT id, title_fa, body_fa, kind, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`).all(user.id) as Array<Record<string, unknown>>;
  const unread = (db.prepare(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND is_read = 0`).get(user.id) as { c: number }).c;
  return ok({
    notifications: rows.map((n) => ({ id: n.id, titleFa: n.title_fa, bodyFa: n.body_fa, kind: n.kind, isRead: Boolean(n.is_read), createdAt: n.created_at })),
    unread,
  });
});

export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<{ action?: string; id?: number }>(req);
  if (body.action === 'read-all') {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(user.id);
    return ok({ unread: 0 });
  }
  if (body.action === 'read' && body.id) {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(body.id, user.id);
  }
  const unread = (db.prepare(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND is_read = 0`).get(user.id) as { c: number }).c;
  return ok({ unread });
});
