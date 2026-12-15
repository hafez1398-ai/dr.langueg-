import { getDb, safeJson } from '@/lib/db';
import { ok, withPublic } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = withPublic(async () => {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM plans ORDER BY sort_order`).all() as Array<{ id: string; name_fa: string; price_toman: number; duration_days: number; features_json: string }>;
  return ok({ plans: rows.map((p) => ({ id: p.id, nameFa: p.name_fa, priceToman: p.price_toman, durationDays: p.duration_days, features: safeJson<string[]>(p.features_json, []) })) });
});
