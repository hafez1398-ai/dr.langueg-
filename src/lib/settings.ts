import type { DB } from '@/lib/db';
import { safeJson } from '@/lib/db';

/**
 * Platform settings, feature flags and plan entitlements
 * ─────────────────────────────────────────────────────
 * One source of truth for the `settings` table keys (`site`, `limits`,
 * `features`) and for plan-based quotas. Both the public site-config route and
 * the API guards read through these helpers, so a flag toggled in the admin
 * panel takes effect on the next request everywhere.
 */

export type FeatureKey = 'aiTutor' | 'conversationLab' | 'pronunciationLab' | 'stories' | 'classes' | 'showPricing';
export type PlanId = 'free' | 'pro' | 'premium';

export interface SiteSettings {
  titleFa?: string;
  nameFa?: string;
  taglineFa?: string;
  supportEmail?: string;
  announcementFa?: string;
  maintenanceMode?: boolean;
  maintenance?: boolean;
  [key: string]: unknown;
}

export interface LimitsSettings {
  tutorDailyMessages: number;
  conversationDailySessions: number;
  maxActiveConversations: number;
  registrationOpen: boolean;
  [key: string]: unknown;
}

export interface FeatureSettings {
  aiTutor: boolean;
  conversationLab: boolean;
  pronunciationLab: boolean;
  stories: boolean;
  classes: boolean;
  showPricing: boolean;
  [key: string]: unknown;
}

export type SettingsKey = 'site' | 'limits' | 'features';

export const SETTINGS_DEFAULTS = {
  site: { titleFa: 'LINGUA AI', taglineFa: '', supportEmail: '', announcementFa: '', maintenanceMode: false },
  limits: { tutorDailyMessages: 50, conversationDailySessions: 10, maxActiveConversations: 5, registrationOpen: true },
  features: { aiTutor: true, conversationLab: true, pronunciationLab: true, stories: true, classes: true, showPricing: true },
} as const;

export function readSettingRaw<T extends Record<string, unknown>>(db: DB, key: SettingsKey): Partial<T> {
  const row = db.prepare(`SELECT value_json FROM settings WHERE key = ?`).get(key) as { value_json: string } | undefined;
  const parsed = safeJson<unknown>(row?.value_json, {});
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Partial<T>) : {};
}

export function getSiteSettings(db: DB): SiteSettings {
  return { ...SETTINGS_DEFAULTS.site, ...readSettingRaw<SiteSettings>(db, 'site') };
}

export function getLimits(db: DB): LimitsSettings {
  const raw = readSettingRaw<LimitsSettings>(db, 'limits');
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };
  return {
    ...SETTINGS_DEFAULTS.limits,
    ...raw,
    tutorDailyMessages: num(raw.tutorDailyMessages, 50, 1, 1000),
    conversationDailySessions: num(raw.conversationDailySessions, 10, 1, 200),
    maxActiveConversations: num(raw.maxActiveConversations, 5, 1, 50),
    registrationOpen: raw.registrationOpen !== false,
  };
}

export function getFeatures(db: DB): FeatureSettings {
  const raw = readSettingRaw<FeatureSettings>(db, 'features');
  const out = { ...SETTINGS_DEFAULTS.features } as FeatureSettings;
  for (const key of Object.keys(SETTINGS_DEFAULTS.features) as FeatureKey[]) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key] as boolean;
  }
  return out;
}

export function isMaintenanceOn(db: DB): boolean {
  const site = getSiteSettings(db);
  return Boolean(site.maintenanceMode) || Boolean(site.maintenance);
}

/**
 * Merge-save a settings key. Keys that are not part of the known shape are
 * preserved (so older keys like `nameFa` are never silently dropped), and a
 * partial value only overwrites the fields it actually contains.
 */
export function saveSetting(db: DB, key: SettingsKey, value: Record<string, unknown>): Record<string, unknown> {
  const current = readSettingRaw<Record<string, unknown>>(db, key);
  const merged = { ...current, ...(value && typeof value === 'object' ? value : {}) };
  // Keep the legacy `maintenance` alias in sync with `maintenanceMode` so
  // turning maintenance off actually takes effect even on old rows.
  if (key === 'site' && typeof merged.maintenanceMode === 'boolean') {
    merged.maintenance = merged.maintenanceMode;
  }
  db.prepare(`INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`).run(
    key, JSON.stringify(merged), new Date().toISOString(),
  );
  return merged;
}

// ───────────────────────────── Plan entitlements ─────────────────────────────

export interface PlanEntitlements {
  /** Daily messages for the AI tutor. */
  tutorDailyMessages: number;
  /** Daily conversation sessions. */
  conversationDailySessions: number;
  /** Max simultaneously active conversation sessions. */
  maxActiveConversations: number;
  /** Max concurrently active stories/tutor etc. — kept simple for now. */
  labelFa: string;
}

/** Base quotas per plan; the admin `limits` settings act as the `free` tier and the floor for every tier. */
export const PLAN_MULTIPLIERS: Record<PlanId, { tutor: number; conversation: number; active: number; labelFa: string }> = {
  free: { tutor: 1, conversation: 1, active: 1, labelFa: 'رایگان' },
  pro: { tutor: 3, conversation: 3, active: 2, labelFa: 'حرفه‌ای' },
  premium: { tutor: 10, conversation: 6, active: 4, labelFa: 'ویژه' },
};

export function normalizePlan(plan: string | null | undefined): PlanId {
  return plan === 'pro' || plan === 'premium' ? plan : 'free';
}

/**
 * Effective quotas for a user. An expired paid plan falls back to free.
 * The admin `limits` values are the free-tier base, multiplied per plan.
 */
export function getEntitlements(db: DB, user: { plan?: string | null; plan_expires_at?: string | null }): PlanEntitlements {
  const limits = getLimits(db);
  let plan = normalizePlan(user.plan);
  if (plan !== 'free' && user.plan_expires_at && new Date(user.plan_expires_at).getTime() < Date.now()) {
    plan = 'free';
  }
  const m = PLAN_MULTIPLIERS[plan];
  return {
    tutorDailyMessages: Math.round(limits.tutorDailyMessages * m.tutor),
    conversationDailySessions: Math.round(limits.conversationDailySessions * m.conversation),
    maxActiveConversations: Math.round(limits.maxActiveConversations * m.active),
    labelFa: m.labelFa,
  };
}

/** True when the user's paid plan has expired (so callers can surface a downgrade notice). */
export function isPlanExpired(user: { plan?: string | null; plan_expires_at?: string | null }): boolean {
  const plan = normalizePlan(user.plan);
  return plan !== 'free' && !!user.plan_expires_at && new Date(user.plan_expires_at).getTime() < Date.now();
}
