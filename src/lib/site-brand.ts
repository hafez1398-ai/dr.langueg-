/**
 * Site brand (platform name + tagline) — pure helpers shared by server pages,
 * the public `/api/site-config` route, the admin settings form and the Logo.
 *
 * Settings live in the `settings` table under key `site`. Older seeds stored the
 * name as `nameFa` while the admin form saves `titleFa`; both are accepted so a
 * saved platform name is always picked up.
 */

export interface SiteBrand {
  titleFa: string;
  taglineFa: string;
}

export const DEFAULT_BRAND_NAME = 'LINGUA AI';
export const DEFAULT_BRAND_TAGLINE = 'اکوسیستم هوشمند یادگیری انگلیسی';

/** True when the text contains Persian/Arabic script characters. */
export function hasPersianScript(text: string | null | undefined): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

/** Resolve a stored `site` settings object into a displayable brand. */
export function resolveSiteBrand(raw: unknown): SiteBrand {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = String(s.titleFa ?? s.nameFa ?? '').trim();
  const tagline = String(s.taglineFa ?? '').trim();
  return {
    titleFa: title || DEFAULT_BRAND_NAME,
    taglineFa: tagline || DEFAULT_BRAND_TAGLINE,
  };
}

/**
 * Split the brand name for the two-tone logo ("LINGUA" + highlighted "AI").
 * The last word is highlighted; a single-word name stays whole in the first part.
 */
export function splitBrandName(name: string): { head: string; tail: string } {
  const clean = String(name || '').trim();
  if (!clean) return { head: DEFAULT_BRAND_NAME.split(' ')[0], tail: 'AI' };
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { head: parts[0], tail: '' };
  const tail = parts.pop() as string;
  return { head: parts.join(' '), tail };
}
