import { getDb, safeJson } from '@/lib/db';
import { fail, ApiError } from '@/lib/api';
import { getFeatures, isMaintenanceOn, type FeatureKey } from '@/lib/settings';
import type { SessionUser } from '@/lib/auth';

/**
 * Server-side enforcement of platform feature flags + maintenance mode.
 *
 * The admin toggles in the settings panel used to only hide navigation items,
 * so any direct API call (or typed URL) still worked. These guards close that
 * gap: a feature that is switched off returns 403 for every non-admin role and
 * writes an audit entry the first time it is hit in a request.
 */

/**
 * Assert a feature flag is enabled for this user.
 * Returns a NextResponse (403) when disabled, or null when allowed.
 * Admins bypass flags so they can always configure the platform.
 */
export function featureGuard(user: SessionUser, feature: FeatureKey) {
  if (user.role === 'admin') return null;
  const db = getDb();
  const features = getFeatures(db);
  if (features[feature] === false) {
    return fail('این قابلیت در حال حاضر توسط مدیر سیستم غیرفعال شده است.', 403, { feature });
  }
  return null;
}

/** Throwable variant for handlers that prefer exceptions (caught by withAuth → handleError). */
export function assertFeature(user: SessionUser, feature: FeatureKey): void {
  if (user.role === 'admin') return;
  const features = getFeatures(getDb());
  if (features[feature] === false) {
    throw new ApiError('این قابلیت در حال حاضر توسط مدیر سیستم غیرفعال شده است.', 403);
  }
}

/**
 * Maintenance gate for learner APIs. Pages already show a maintenance screen
 * for non-admins; this makes sure API calls cannot bypass it.
 */
export function assertNotMaintenance(user: SessionUser): void {
  if (user.role === 'admin') return;
  if (isMaintenanceOn(getDb())) {
    throw new ApiError('سامانه موقتاً در حال به‌روزرسانی است. لطفاً چند دقیقهٔ دیگر دوباره تلاش کن.', 503);
  }
}

/**
 * Registration gate — reads `limits.registrationOpen`. Used by /api/auth/register
 * (the route previously read the raw row itself).
 */
export function registrationOpen(): boolean {
  const db = getDb();
  const row = db.prepare(`SELECT value_json FROM settings WHERE key = 'limits'`).get() as { value_json: string } | undefined;
  const limits = safeJson<{ registrationOpen?: boolean }>(row?.value_json, {});
  return limits.registrationOpen !== false;
}
