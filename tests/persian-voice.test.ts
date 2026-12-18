import { describe, it, expect } from 'vitest';
import { pickVoiceFor } from '@/lib/speech';
import {
  PERSIAN_VOICE_LANG,
  PERSIAN_VOICE_STORAGE_KEY,
  buildMeaningSpeech,
  cleanForSpeech,
  hasPersianText,
  readPersianVoiceEnabled,
  writePersianVoiceEnabled,
} from '@/lib/persian-voice';

type V = { lang: string; name: string };

const voices: V[] = [
  { lang: 'en-US', name: 'Google US English' },
  { lang: 'en-US', name: 'Alex' },
  { lang: 'en-GB', name: 'Daniel' },
  { lang: 'fa-IR', name: 'Persian (Iran)' },
  { lang: 'fa_IR', name: 'Dari Persian' },
  { lang: 'de-DE', name: 'Anna' },
];

describe('pickVoiceFor (language-aware voice selection)', () => {
  it('prefers natural-sounding English voices for en-US', () => {
    expect(pickVoiceFor(voices, 'en-US')?.name).toBe('Google US English');
  });

  it('falls back to the exact English region, then any English voice', () => {
    expect(pickVoiceFor(voices, 'en-AU')?.lang).toBe('en-US'); // no en-AU → any en*
  });

  it('picks a Persian voice for fa-IR and normalizes fa_IR tags', () => {
    expect(pickVoiceFor(voices, 'fa-IR')?.name).toBe('Persian (Iran)');
    expect(pickVoiceFor([{ lang: 'fa_IR', name: 'Dari Persian' }, ...voices.slice(0, 3)], 'fa-IR')?.name).toBe('Dari Persian');
  });

  it('NEVER hands an English voice to Persian text', () => {
    const englishOnly = voices.filter((v) => !v.lang.startsWith('fa'));
    expect(pickVoiceFor(englishOnly, 'fa-IR')).toBeNull();
    expect(pickVoiceFor([], 'fa-IR')).toBeNull();
  });

  it('returns null for a non-English language with only unrelated voices', () => {
    expect(pickVoiceFor([{ lang: 'en-US', name: 'Alex' }, { lang: 'fr-FR', name: 'Thomas' }], 'ar-SA')).toBeNull();
  });

  it('honours an explicitly chosen voice name when it exists', () => {
    expect(pickVoiceFor(voices, 'en-US', 'Daniel')?.name).toBe('Daniel');
    expect(pickVoiceFor(voices, 'en-US', 'does-not-exist')?.name).toBe('Google US English');
  });
});

describe('Persian meaning speech preparation', () => {
  it('detects Persian script', () => {
    expect(hasPersianText('مادر')).toBe(true);
    expect(hasPersianText('دانش‌آموز، دانشجو')).toBe(true);
    expect(hasPersianText('mother')).toBe(false);
    expect(hasPersianText('')).toBe(false);
    expect(hasPersianText(null)).toBe(false);
  });

  it('cleans slashes and extra spaces for TTS', () => {
    expect(cleanForSpeech('  «مادر»  /  مامان ')).toBe('مادر مامان');
    expect(cleanForSpeech(null)).toBe('');
  });

  it('builds speech text only from Persian meanings', () => {
    expect(buildMeaningSpeech('مادر')).toBe('مادر');
    expect(buildMeaningSpeech('دانش‌آموز، دانشجو')).toBe('دانش‌آموز، دانشجو');
    expect(buildMeaningSpeech('a female parent')).toBe(''); // English-only → silent
    expect(buildMeaningSpeech('')).toBe('');
    expect(buildMeaningSpeech(undefined)).toBe('');
  });
});

describe('Persian voice preference persistence (graceful without browser storage)', () => {
  it('defaults to off when no window/localStorage exists (node env, SSR)', () => {
    expect(readPersianVoiceEnabled()).toBe(false);
    expect(() => writePersianVoiceEnabled(true)).not.toThrow();
    expect(readPersianVoiceEnabled()).toBe(false);
  });

  it('exposes stable storage key and language tag', () => {
    expect(PERSIAN_VOICE_STORAGE_KEY).toBe('lingua-fa-voice');
    expect(PERSIAN_VOICE_LANG).toBe('fa-IR');
  });
});
