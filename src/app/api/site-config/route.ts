import { getDb } from '@/lib/db';
import { ok, withPublic } from '@/lib/api';
import { resolveSiteBrand } from '@/lib/site-brand';
import { getSiteSettings, getLimits, getFeatures, isMaintenanceOn } from '@/lib/settings';

export const runtime = 'nodejs';

/** GET /api/site-config → public site settings + feature flags (no secrets) */
export const GET = withPublic(async () => {
  const db = getDb();
  const site = getSiteSettings(db);
  const limits = getLimits(db);
  const features = getFeatures(db);
  const brand = resolveSiteBrand(site);

  return ok({
    site: {
      titleFa: brand.titleFa,
      taglineFa: brand.taglineFa,
      supportEmail: String(site.supportEmail || ''),
      announcementFa: String(site.announcementFa || ''),
      maintenanceMode: isMaintenanceOn(db),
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
