import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_BRAND_TAGLINE,
  hasPersianScript,
  resolveSiteBrand,
  splitBrandName,
} from '@/lib/site-brand';

describe('resolveSiteBrand', () => {
  it('prefers the admin form key titleFa', () => {
    expect(resolveSiteBrand({ titleFa: 'لینگوا تست', taglineFa: 'شعار' })).toEqual({ titleFa: 'لینگوا تست', taglineFa: 'شعار' });
  });

  it('accepts the legacy seed key nameFa', () => {
    expect(resolveSiteBrand({ nameFa: 'LINGUA AI', taglineFa: 'اکوسیستم' }).titleFa).toBe('LINGUA AI');
  });

  it('prefers titleFa when both keys exist', () => {
    expect(resolveSiteBrand({ titleFa: 'جدید', nameFa: 'قدیمی' }).titleFa).toBe('جدید');
  });

  it('falls back to the defaults for empty/missing settings', () => {
    expect(resolveSiteBrand(null)).toEqual({ titleFa: DEFAULT_BRAND_NAME, taglineFa: DEFAULT_BRAND_TAGLINE });
    expect(resolveSiteBrand({ titleFa: '   ' }).titleFa).toBe(DEFAULT_BRAND_NAME);
    expect(resolveSiteBrand({ taglineFa: '' }).taglineFa).toBe(DEFAULT_BRAND_TAGLINE);
  });
});

describe('splitBrandName', () => {
  it('highlights the last word of a multi-word brand', () => {
    expect(splitBrandName('LINGUA AI')).toEqual({ head: 'LINGUA', tail: 'AI' });
    expect(splitBrandName('My English School')).toEqual({ head: 'My English', tail: 'School' });
  });

  it('keeps a single-word brand whole', () => {
    expect(splitBrandName('لینگوا')).toEqual({ head: 'لینگوا', tail: '' });
  });

  it('handles empty input', () => {
    expect(splitBrandName('')).toEqual({ head: 'LINGUA', tail: 'AI' });
    expect(splitBrandName('   ')).toEqual({ head: 'LINGUA', tail: 'AI' });
  });
});

describe('hasPersianScript', () => {
  it('detects Persian/Arabic script', () => {
    expect(hasPersianScript('لینگوا تست')).toBe(true);
    expect(hasPersianScript('LINGUA AI')).toBe(false);
    expect(hasPersianScript('Lingua فارسی')).toBe(true);
    expect(hasPersianScript(null)).toBe(false);
  });
});
