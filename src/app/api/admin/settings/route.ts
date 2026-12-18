import { z } from 'zod';
import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { saveSetting, getSiteSettings, getLimits, getFeatures, type SettingsKey } from '@/lib/settings';

export const runtime = 'nodejs';

export const GET = withAuth(
  async () => {
    const db = getDb();
    const rows = db.prepare(`SELECT key, value_json, updated_at FROM settings`).all() as Array<{ key: string; value_json: string; updated_at: string }>;
    const settings: Record<string, unknown> = {};
    for (const r of rows) settings[r.key] = safeJson<unknown>(r.value_json, null);
    const audits = db.prepare(`SELECT a.id, a.action, a.entity, a.entity_id, a.created_at, u.name user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 15`).all() as Array<Record<string, unknown>>;
    return ok({
      settings,
      // Resolved, defaults-applied views (never contain secrets).
      resolved: { site: getSiteSettings(db), limits: getLimits(db), features: getFeatures(db) },
      audits: audits.map((a) => ({ id: a.id, action: a.action, entity: a.entity, entityId: a.entity_id, createdAt: a.created_at, userName: a.user_name })),
    });
  },
  { roles: ['admin'] },
);

const siteSchema = z.object({
  titleFa: z.string().trim().min(1).max(60).optional(),
  nameFa: z.string().trim().max(60).optional(),
  taglineFa: z.string().trim().max(160).optional(),
  supportEmail: z.string().trim().email().max(120).or(z.literal('')).optional(),
  announcementFa: z.string().max(300).optional(),
  maintenanceMode: z.boolean().optional(),
}).strict();

const limitsSchema = z.object({
  tutorDailyMessages: z.number().int().min(1).max(1000).optional(),
  conversationDailySessions: z.number().int().min(1).max(200).optional(),
  maxActiveConversations: z.number().int().min(1).max(50).optional(),
  registrationOpen: z.boolean().optional(),
}).strict();

const featuresSchema = z.object({
  aiTutor: z.boolean().optional(),
  conversationLab: z.boolean().optional(),
  pronunciationLab: z.boolean().optional(),
  stories: z.boolean().optional(),
  classes: z.boolean().optional(),
  showPricing: z.boolean().optional(),
}).strict();

const schemas: Record<SettingsKey, z.ZodType<Record<string, unknown>>> = {
  site: siteSchema as unknown as z.ZodType<Record<string, unknown>>,
  limits: limitsSchema as unknown as z.ZodType<Record<string, unknown>>,
  features: featuresSchema as unknown as z.ZodType<Record<string, unknown>>,
};

/**
 * PUT /api/admin/settings → validated, merge-safe update.
 * Only known fields are written; unknown keys already stored (e.g. legacy
 * `nameFa`) are preserved instead of being wiped by a full-object replace.
 */
export const PUT = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<{ key?: string; value?: unknown }>(req);
    const key = body.key as SettingsKey | undefined;
    if (!key || !(key in schemas)) return fail('کلید تنظیمات نامعتبر است.');
    const parsed = schemas[key].safeParse(body.value ?? {});
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return fail(`مقدار تنظیمات نامعتبر است: ${first?.path?.join('.') || ''} — ${first?.message || ''}`, 400);
    }
    // Refuse to lock the platform's last admin out via maintenance/feature flags? Not applicable here.
    const merged = saveSetting(db, key, parsed.data as Record<string, unknown>);
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json) VALUES (?, 'settings.update', 'settings', ?, ?)`).run(admin.id, key, JSON.stringify({ key, fields: Object.keys(parsed.data as object) }));
    return ok({ saved: true, value: merged });
  },
  { roles: ['admin'] },
);
