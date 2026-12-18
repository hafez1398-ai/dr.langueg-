/**
 * Persian meaning voice-over — small, dependency-free helpers.
 *
 * The learner can switch on «پخش فارسی معنی» and every time a word is selected
 * (opened in the vocabulary bank, revealed in a lesson, answered in review, …)
 * its Persian meaning is read aloud with the browser's Persian TTS voice.
 *
 * Everything degrades gracefully: when the browser has no Persian voice the
 * feature stays silent (it never reads Persian text with an English voice).
 */

export const PERSIAN_VOICE_STORAGE_KEY = 'lingua-fa-voice';
export const PERSIAN_VOICE_LANG = 'fa-IR';
/** Fired on window whenever the preference changes (same tab). */
export const PERSIAN_VOICE_EVENT = 'lingua:fa-voice-change';

/** Persisted preference: read the Persian meaning aloud whenever a word is selected. */
export function readPersianVoiceEnabled(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(PERSIAN_VOICE_STORAGE_KEY) === '1';
  } catch {
    /* storage blocked (sandboxed iframe / privacy mode) — keep it silent */
    return false;
  }
}

export function writePersianVoiceEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (enabled) window.localStorage.setItem(PERSIAN_VOICE_STORAGE_KEY, '1');
    else window.localStorage.removeItem(PERSIAN_VOICE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PERSIAN_VOICE_EVENT, { detail: { enabled: Boolean(enabled) } }));
    }
  } catch {
    /* ignore */
  }
}

/** Persian/Arabic script characters (used to detect Persian text). */
export function hasPersianText(text: string | null | undefined): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

/** Remove characters TTS engines read awkwardly (slashes, IPA marks, extra spaces). */
export function cleanForSpeech(text: string | null | undefined): string {
  return String(text || '')
    .replace(/[/«»]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Build the Persian text read aloud for a vocabulary item's meaning.
 * Only Persian text is spoken: if the meaning has no Persian script at all
 * (e.g. an English-only definition) the function returns '' so nothing
 * awkward is read. Multiple Persian senses ("دانش‌آموز، دانشجو") are read as-is.
 */
export function buildMeaningSpeech(meaningFa: string | null | undefined): string {
  const clean = cleanForSpeech(meaningFa);
  if (!clean || !hasPersianText(clean)) return '';
  return clean;
}
