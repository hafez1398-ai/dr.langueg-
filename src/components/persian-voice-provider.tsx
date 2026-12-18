'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  PERSIAN_VOICE_EVENT,
  PERSIAN_VOICE_LANG,
  PERSIAN_VOICE_STORAGE_KEY,
  buildMeaningSpeech,
  hasPersianText,
  readPersianVoiceEnabled,
  writePersianVoiceEnabled,
} from '@/lib/persian-voice';
import { listPersianVoices, speak, ttsSupported } from '@/lib/speech';

interface PersianVoiceCtx {
  /** Whether the learner wants Persian meanings read aloud when a word is selected. */
  enabled: boolean;
  /** Whether the browser exposes at least one Persian voice (TTS). */
  available: boolean;
  /** Whether the browser supports TTS at all. */
  supported: boolean;
  setEnabled: (on: boolean) => void;
  toggle: () => void;
  /**
   * Auto mode: if the feature is on, the browser has a Persian voice and the
   * text contains Persian, read it aloud. Silent no-op otherwise.
   */
  speakPersian: (text: string | null | undefined) => void;
  /** Auto mode helper for a vocabulary meaning ("word یعنی معنی" is avoided: reads the meaning). */
  speakMeaning: (meaningFa: string | null | undefined) => void;
  /**
   * Explicit user request (a speaker button): read Persian text aloud right now,
   * even when the auto toggle is off. No-op when no Persian voice exists.
   */
  speakPersianNow: (text: string | null | undefined) => void;
}

const DEFAULT_CTX: PersianVoiceCtx = {
  enabled: false,
  available: false,
  supported: false,
  setEnabled: () => {},
  toggle: () => {},
  speakPersian: () => {},
  speakMeaning: () => {},
  speakPersianNow: () => {},
};

const Ctx = createContext<PersianVoiceCtx>(DEFAULT_CTX);

/** Detect Persian voices lazily — many browsers populate `getVoices()` asynchronously. */
function usePersianVoicesAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!ttsSupported()) return;
    let cancelled = false;
    const refresh = () => {
      if (!cancelled) setAvailable(listPersianVoices().length > 0);
    };
    refresh();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', refresh);
    } catch {
      /* ignore */
    }
    const t = setTimeout(refresh, 900);
    return () => {
      cancelled = true;
      clearTimeout(t);
      try {
        window.speechSynthesis.removeEventListener('voiceschanged', refresh);
      } catch {
        /* ignore */
      }
    };
  }, []);
  return available;
}

export function PersianVoiceProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  // Detected after mount only, so SSR markup and the first client render match.
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    setSupported(ttsSupported());
  }, []);
  const available = usePersianVoicesAvailable();

  // Read the persisted preference after mount (avoids SSR/client mismatch).
  useEffect(() => {
    setEnabledState(readPersianVoiceEnabled());
    setHydrated(true);
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      setEnabledState(Boolean(detail?.enabled));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === PERSIAN_VOICE_STORAGE_KEY) setEnabledState(e.newValue === '1');
    };
    window.addEventListener(PERSIAN_VOICE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PERSIAN_VOICE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setEnabled = useCallback((on: boolean) => {
    setEnabledState(on);
    writePersianVoiceEnabled(on);
  }, []);

  const toggle = useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  const speakPersianNow = useCallback(
    (text: string | null | undefined) => {
      if (!supported) return;
      const clean = String(text || '').trim();
      if (!clean || !hasPersianText(clean)) return;
      try {
        // `speak()` is a silent no-op when the browser has no Persian voice
        // (it never cancels the current English audio in that case).
        void speak(clean, { lang: PERSIAN_VOICE_LANG, rate: 0.95 });
      } catch {
        /* ignore */
      }
    },
    [supported],
  );

  const speakPersian = useCallback(
    (text: string | null | undefined) => {
      if (!enabled) return;
      speakPersianNow(text);
    },
    [enabled, speakPersianNow],
  );

  const speakMeaning = useCallback(
    (meaningFa: string | null | undefined) => {
      if (!enabled) return;
      const text = buildMeaningSpeech(meaningFa);
      if (text) speakPersianNow(text);
    },
    [enabled, speakPersianNow],
  );

  return (
    <Ctx.Provider value={{ enabled: hydrated && enabled, available, supported, setEnabled, toggle, speakPersian, speakMeaning, speakPersianNow }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePersianVoice(): PersianVoiceCtx {
  return useContext(Ctx);
}
