import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withAuth(
  async () => {
    const db = getDb();
    const rows = db.prepare(`SELECT key, value_json, updated_at FROM settings`).all() as Array<{ key: string; value_json: string; updated_at: string }>;
    const settings: Record<string, unknown> = {};
    for (const r of rows) settings[r.key] = safeJson<unknown>(r.value_json, null);
    const audits = db.prepare(`SELECT a.id, a.action, a.entity, a.entity_id, a.created_at, u.name user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 15`).all() as Array<Record<string, unknown>>;
    return ok({ settings, audits: audits.map((a) => ({ id: a.id, action: a.action, entity: a.entity, entityId: a.entity_id, createdAt: a.created_at, userName: a.user_name })) });
  },
  { roles: ['admin'] },
);

export const PUT = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<{ key?: string; value?: unknown }>(req);
    if (!body.key || !['site', 'limits', 'features'].includes(body.key)) return fail('کلید تنظیمات نامعتبر است.');
    db.prepare(`INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`).run(body.key, JSON.stringify(body.value ?? {}), new Date().toISOString());
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json) VALUES (?, 'settings.update', 'settings', ?, ?)`).run(admin.id, body.key, JSON.stringify({ key: body.key }));
    return ok({ saved: true });
  },
  { roles: ['admin'] },
);
