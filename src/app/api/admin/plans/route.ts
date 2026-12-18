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
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<{ id?: string; nameFa?: string; priceToman?: number; durationDays?: number; features?: string[] }>(req);
    if (!body.id) return fail('شناسهٔ طرح لازم است.');
    const exists = db.prepare(`SELECT id FROM plans WHERE id = ?`).get(body.id);
    if (!exists) return fail('طرح پیدا نشد.', 404);

    let nameFa: string | null = null;
    if (body.nameFa !== undefined) {
      const n = String(body.nameFa).trim();
      if (n.length < 2 || n.length > 40) return fail('نام طرح باید بین ۲ تا ۴۰ کاراکتر باشد.', 400);
      nameFa = n;
    }
    let price: number | null = null;
    if (body.priceToman !== undefined) {
      const p = Number(body.priceToman);
      if (!Number.isFinite(p) || p < 0 || p > 100_000_000) return fail('قیمت طرح نامعتبر است.', 400);
      price = Math.round(p);
    }
    let duration: number | null = null;
    if (body.durationDays !== undefined) {
      const d = Number(body.durationDays);
      if (!Number.isFinite(d) || d < 0 || d > 3650) return fail('مدت طرح نامعتبر است.', 400);
      duration = Math.round(d);
    }
    let featuresJson: string | null = null;
    if (body.features !== undefined) {
      if (!Array.isArray(body.features)) return fail('فهرست امکانات نامعتبر است.', 400);
      const feats = body.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 12).map((f) => f.slice(0, 120));
      featuresJson = JSON.stringify(feats);
    }

    db.prepare(`UPDATE plans SET name_fa = COALESCE(?, name_fa), price_toman = COALESCE(?, price_toman), duration_days = COALESCE(?, duration_days), features_json = COALESCE(?, features_json) WHERE id = ?`).run(
      nameFa, price, duration, featuresJson, body.id,
    );
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, 'plan.update', 'plan', ?, ?, ?)`).run(
      admin.id, body.id, JSON.stringify({ nameFa, price, duration, features: featuresJson ? safeJson<string[]>(featuresJson, []).length : undefined }), new Date().toISOString(),
    );
    return ok({ updated: true });
  },
  { roles: ['admin'] },
);
