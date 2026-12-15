import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withAuth(
  async () => {
    const db = getDb();
    const plans = db.prepare(`SELECT * FROM plans ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
    const distribution = db.prepare(`SELECT plan, COUNT(*) c FROM users GROUP BY plan`).all() as Array<{ plan: string; c: number }>;
    return ok({
      plans: plans.map((p) => ({ id: p.id, nameFa: p.name_fa, priceToman: p.price_toman, durationDays: p.duration_days, features: safeJson<string[]>(String(p.features_json || '[]'), []), sortOrder: p.sort_order })),
      distribution: distribution.map((d) => ({ plan: d.plan, count: d.c })),
    });
  },
  { roles: ['admin'] },
);

export const PUT = withAuth(
  async ({ req }) => {
    const db = getDb();
    const body = await readJson<{ id?: string; nameFa?: string; priceToman?: number; durationDays?: number; features?: string[] }>(req);
    if (!body.id) return fail('شناسهٔ طرح لازم است.');
    const exists = db.prepare(`SELECT id FROM plans WHERE id = ?`).get(body.id);
    if (!exists) return fail('طرح پیدا نشد.', 404);
    db.prepare(`UPDATE plans SET name_fa = COALESCE(?, name_fa), price_toman = COALESCE(?, price_toman), duration_days = COALESCE(?, duration_days), features_json = COALESCE(?, features_json) WHERE id = ?`).run(
      body.nameFa ?? null, body.priceToman === undefined ? null : Math.max(0, Number(body.priceToman)), body.durationDays === undefined ? null : Math.max(0, Number(body.durationDays)),
      body.features ? JSON.stringify(body.features) : null, body.id,
    );
    return ok({ updated: true });
  },
  { roles: ['admin'] },
);
