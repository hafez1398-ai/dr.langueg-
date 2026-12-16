import { getDb, safeJson } from '@/lib/db';
import { ok, withPublic } from '@/lib/api';
import { resolveSiteBrand } from '@/lib/site-brand';

export const runtime = 'nodejs';

/** GET /api/site-config → public site settings + feature flags (no secrets) */
export const GET = withPublic(async () => {
  const db = getDb();
  const read = <T,>(key: string, fallback: T): T => {
    const row = db.prepare(`SELECT value_json FROM settings WHERE key = ?`).get(key) as { value_json: string } | undefined;
    if (!row) return fallback;
    return { ...fallback, ...safeJson<Partial<T>>(row.value_json, {}) } as T;
  };

  const site = read<{ titleFa: string; nameFa?: string; taglineFa: string; supportEmail: string; announcementFa: string; maintenanceMode?: boolean; maintenance?: boolean }>('site', {
    titleFa: 'LINGUA AI', taglineFa: '', supportEmail: '', announcementFa: '', maintenanceMode: false,
  });
  const limits = read<{ tutorDailyMessages: number; conversationDailySessions: number; registrationOpen: boolean }>('limits', {
    tutorDailyMessages: 50, conversationDailySessions: 10, registrationOpen: true,
  });
  const features = read<{ aiTutor: boolean; conversationLab: boolean; pronunciationLab: boolean; stories: boolean; classes: boolean; showPricing: boolean }>('features', {
    aiTutor: true, conversationLab: true, pronunciationLab: true, stories: true, classes: true, showPricing: true,
  });
  const brand = resolveSiteBrand(site);

  return ok({
    site: {
      titleFa: brand.titleFa,
      taglineFa: brand.taglineFa,
      supportEmail: String(site.supportEmail || ''),
      announcementFa: String(site.announcementFa || ''),
      maintenanceMode: Boolean(site.maintenanceMode ?? site.maintenance),
    },
    registrationOpen: limits.registrationOpen !== false,
    features: {
      aiTutor: features.aiTutor !== false,
      conversationLab: features.conversationLab !== false,
      pronunciationLab: features.pronunciationLab !== false,
      stories: features.stories !== false,
      classes: features.classes !== false,
      showPricing: features.showPricing !== false,
    },
  });
});
