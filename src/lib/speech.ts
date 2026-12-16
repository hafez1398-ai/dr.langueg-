'use client';

/**
 * Browser speech helpers:
 *  - speak(text, lang): Text-to-Speech via Web Speech API (no API key needed)
 *  - createRecognizer(): SpeechRecognition wrapper for pronunciation & conversation
 *
 * Both degrade gracefully when the browser doesn't support them.
 */

let cachedVoices: SpeechSynthesisVoice[] = [];

const PREFERRED_VOICE_RE = /google|samantha|daniel|alex|zira|aria|jenny|natural/i;

function normalizeLang(lang: string | null | undefined): string {
  return String(lang || '').toLowerCase().replace(/_/g, '-');
}

/**
 * Pure voice picker (exported for tests).
 * - an explicitly chosen voice name always wins;
 * - then an exact language match (preferring natural-sounding voices for English);
 * - then any voice of the same base language (e.g. `fa` for `fa-IR`);
 * - English may fall back to any `en*` voice, other languages NEVER borrow an
 *   English voice (so a missing Persian voice degrades to "no sound" instead of
 *   reading Persian text with an English pronunciation).
 */
export function pickVoiceFor<T extends { lang: string; name: string }>(voices: T[], lang: string, voiceName?: string): T | null {
  if (!voices?.length) return null;
  if (voiceName) {
    const named = voices.find((v) => v.name === voiceName);
    if (named) return named;
  }
  const want = normalizeLang(lang);
  const base = want.split('-')[0] || '';
  const english = base === 'en';
  return (
    voices.find((v) => normalizeLang(v.lang) === want && (english ? PREFERRED_VOICE_RE.test(v.name) : true)) ||
    voices.find((v) => normalizeLang(v.lang) === want) ||
    voices.find((v) => (base && (normalizeLang(v.lang) === base || normalizeLang(v.lang).startsWith(`${base}-`))) || false) ||
    (english ? voices.find((v) => normalizeLang(v.lang).startsWith('en')) || null : null)
  );
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve([]);
    const existing = window.speechSynthesis.getVoices();
    if (existing.length) {
      cachedVoices = existing;
      return resolve(existing);
    }
    const handler = () => {
      cachedVoices = window.speechSynthesis.getVoices();
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      resolve(cachedVoices);
    };
    window.speechSynthesis.addEventListener('voiceschanged', handler);
    setTimeout(() => resolve(window.speechSynthesis.getVoices()), 800);
  });
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export async function speak(text: string, opts: { lang?: string; rate?: number; pitch?: number; voiceName?: string; onEnd?: () => void } = {}): Promise<void> {
  if (!ttsSupported() || !text) {
    opts.onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  const voices = cachedVoices.length ? cachedVoices : await loadVoices();
  const lang = opts.lang || 'en-US';
  const preferred = pickVoiceFor(voices, lang, opts.voiceName);
  // English may fall back to the browser's default voice; other languages
  // (e.g. Persian) stay silent when no matching voice exists — reading Persian
  // text with an English voice would sound wrong. Crucially, we must NOT cancel
  // whatever is currently playing when we cannot speak at all.
  const baseLang = normalizeLang(lang).split('-')[0];
  if (!preferred && baseLang !== 'en') {
    opts.onEnd?.();
    return;
  }
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = preferred?.lang || lang;
  utter.rate = opts.rate ?? 0.95;
  utter.pitch = opts.pitch ?? 1;
  if (preferred) utter.voice = preferred;
  utter.onend = () => opts.onEnd?.();
  utter.onerror = () => opts.onEnd?.();
  synth.speak(utter);
}

export function stopSpeaking(): void {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

export function listEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
}

/** Persian (fa / fa-IR) voices available in this browser. */
export function listPersianVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => normalizeLang(v.lang).startsWith('fa'));
}

/**
 * Read Persian text aloud with the browser's Persian voice.
 * No-op (silent) when the browser has no Persian voice — never uses an English voice.
 */
export async function speakPersian(text: string, opts: { rate?: number; pitch?: number; onEnd?: () => void } = {}): Promise<void> {
  const clean = String(text || '').trim();
  if (!clean) {
    opts.onEnd?.();
    return;
  }
  await speak(clean, { lang: 'fa-IR', rate: opts.rate ?? 0.95, pitch: opts.pitch, onEnd: opts.onEnd });
}

// ───────────────────────────── Speech recognition ─────────────────────────────

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

export function recognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
}

export interface Recognizer {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function createRecognizer(callbacks: {
  onInterim?: (text: string) => void;
  onFinal: (text: string, confidence: number) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
  lang?: string;
}): Recognizer | null {
  if (!recognitionSupported()) return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = callbacks.lang || 'en-US';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (e) => {
    let finalText = '';
    let interim = '';
    let confidence = 0;
    for (let i = 0; i < e.results.length; i++) {
      const result = e.results[i];
      const alt = result[0];
      if (result.isFinal) {
        finalText += alt.transcript;
        confidence = alt.confidence;
      } else {
        interim += alt.transcript;
      }
    }
    if (interim) callbacks.onInterim?.(interim);
    if (finalText) callbacks.onFinal(finalText.trim(), confidence);
  };
  rec.onerror = (e) => callbacks.onError?.(e.error);
  rec.onend = () => callbacks.onEnd?.();

  return {
    start: () => {
      try {
        rec.start();
      } catch {
        /* already started */
      }
    },
    stop: () => {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    },
    abort: () => {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    },
  };
}

export function speechErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'دسترسی میکروفون داده نشد. در تنظیمات مرورگر اجازهٔ میکروفون را فعال کن.';
    case 'no-speech':
      return 'صدایی شنیده نشد. دوباره تلاش کن و واضح‌تر صحبت کن.';
    case 'audio-capture':
      return 'میکروفونی پیدا نشد. اتصال میکروفون را بررسی کن.';
    case 'network':
      return 'سرویس تشخیص گفتار به شبکه نیاز دارد. اتصال اینترنت را بررسی کن (Chrome یا Edge توصیه می‌شود).';
    case 'aborted':
      return 'ضبط صدا متوقف شد.';
    default:
      return 'خطا در تشخیص گفتار. دوباره تلاش کن.';
  }
}
