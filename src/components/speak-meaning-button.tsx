'use client';

import { useState, useCallback } from 'react';
import { Volume2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { stopSpeaking } from '@/lib/speech';
import { buildMeaningSpeech } from '@/lib/persian-voice';

/**
 * Explicit «بشنو» button next to a Persian meaning.
 *
 * Works independently of the auto toggle: one tap reads the Persian meaning
 * aloud. Disabled (with a clear title) when the browser has no Persian voice.
 */
export function SpeakMeaningButton({
  meaningFa,
  size = 'sm',
  className,
  label,
}: {
  meaningFa: string;
  size?: 'sm' | 'md';
  className?: string;
  label?: string;
}) {
  const { available, supported, speakPersianNow } = usePersianVoice();
  const [playing, setPlaying] = useState(false);
  const text = buildMeaningSpeech(meaningFa);
  const canPlay = supported && available && Boolean(text);

  const play = useCallback(() => {
    if (!canPlay) return;
    setPlaying(true);
    try {
      void speakPersianNow(text);
    } finally {
      // The speech API has no reliable stop event across browsers; a short
      // visual pulse is enough feedback while the utterance plays.
      window.setTimeout(() => setPlaying(false), 1200);
    }
  }, [canPlay, speakPersianNow, text]);

  const dims = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const icon = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const title = !supported
    ? 'مرورگر تو از پخش صدا پشتیبانی نمی‌کند'
    : !available
      ? 'صدای فارسی در این مرورگر نصب نیست'
      : !text
        ? 'متنی برای خواندن نیست'
        : 'خواندن معنی فارسی با صدا';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (playing) {
          stopSpeaking();
          setPlaying(false);
        } else play();
      }}
      disabled={!canPlay}
      title={title}
      aria-label={label || 'خواندن معنی فارسی' }
      data-speak-meaning=""
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1 rounded-full bg-brand-500/10 text-brand-600 ring-1 ring-brand-500/20 transition-all hover:bg-brand-500/20 active:scale-90 dark:text-brand-300',
        label ? 'w-auto px-3' : dims,
        !canPlay && 'cursor-not-allowed opacity-40 ring-0 bg-[var(--bg-soft)] text-[var(--fg-subtle)]',
        className,
      )}
    >
      {playing ? <Loader2 className={cn(icon, 'animate-spin')} /> : <Volume2 className={icon} />}
      {label ? <span className="text-[11px] font-bold">{label}</span> : null}
    </button>
  );
}
