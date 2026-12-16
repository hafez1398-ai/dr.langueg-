'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { DEFAULT_BRAND_NAME, DEFAULT_BRAND_TAGLINE, hasPersianScript, resolveSiteBrand, splitBrandName, type SiteBrand } from '@/lib/site-brand';

const FALLBACK: SiteBrand = { titleFa: DEFAULT_BRAND_NAME, taglineFa: DEFAULT_BRAND_TAGLINE };

let cachedBrand: SiteBrand | null = null;
let brandPromise: Promise<SiteBrand> | null = null;

/** Read the platform name/tagline configured in admin settings (cached per page load). */
function fetchSiteBrand(): Promise<SiteBrand> {
  if (cachedBrand) return Promise.resolve(cachedBrand);
  if (!brandPromise) {
    brandPromise = fetch('/api/site-config', { cache: 'no-store', credentials: 'omit' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { ok?: boolean; data?: { site?: unknown } } | null) => {
        cachedBrand = json?.ok ? resolveSiteBrand(json.data?.site) : FALLBACK;
        return cachedBrand;
      })
      .catch(() => FALLBACK);
  }
  return brandPromise;
}

/** Let callers (e.g. the admin settings page) push a fresh brand without a reload. */
export function primeSiteBrand(site: unknown): void {
  cachedBrand = resolveSiteBrand(site);
  brandPromise = Promise.resolve(cachedBrand);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('lingua:brand-updated'));
    } catch {
      /* ignore */
    }
  }
}

export function useSiteBrand(): SiteBrand {
  const [brand, setBrand] = useState<SiteBrand>(cachedBrand || FALLBACK);
  useEffect(() => {
    let cancelled = false;
    if (!cachedBrand) {
      fetchSiteBrand().then((b) => {
        if (!cancelled) setBrand(b);
      });
    }
    const onBrand = () => {
      if (!cancelled && cachedBrand) setBrand(cachedBrand);
    };
    window.addEventListener('lingua:brand-updated', onBrand);
    return () => {
      cancelled = true;
      window.removeEventListener('lingua:brand-updated', onBrand);
    };
  }, []);
  return brand;
}

export function Logo({
  size = 'md',
  href = '/',
  withText = true,
  className,
  brand: brandOverride,
}: {
  size?: 'sm' | 'md' | 'lg';
  href?: string | null;
  withText?: boolean;
  className?: string;
  brand?: SiteBrand | null;
}) {
  const liveBrand = useSiteBrand();
  const brand = brandOverride || liveBrand;
  const box = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const text = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const { head, tail } = splitBrandName(brand.titleFa);
  const brandIsEnglish = !hasPersianScript(brand.titleFa);
  const inner = (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className={cn('relative grid place-items-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-accent-500 text-white shadow-glow', box)}>
        <svg viewBox="0 0 32 32" fill="none" className="h-[58%] w-[58%]" aria-hidden>
          <path d="M7 22.5c4.2-1.3 6.4-4.2 7.6-10.5C15.8 18.3 18 21.2 22.2 22.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.5 24.5h11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="23.5" cy="9.5" r="2.2" fill="currentColor" />
        </svg>
        <span className="absolute -left-0.5 -top-0.5 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-[var(--bg-card)]" />
      </span>
      {withText ? (
        <span className="flex flex-col leading-none">
          <span
            className={cn('font-extrabold tracking-tight text-[var(--fg)]', brandIsEnglish ? 'en-block' : '', text)}
            style={brandIsEnglish ? { fontFamily: "'Inter Variable', sans-serif" } : undefined}
          >
            {head}
            {tail ? <span className="text-brand-500"> {tail}</span> : null}
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-[var(--fg-muted)]">{brand.taglineFa}</span>
        </span>
      ) : null}
    </span>
  );
  if (!href) return inner;
  return (
    <Link href={href} className="inline-flex" aria-label={brand.titleFa}>
      {inner}
    </Link>
  );
}
