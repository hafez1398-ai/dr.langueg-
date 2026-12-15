'use client';

import { useState, useCallback } from 'react';
import { Volume2, Loader2 } from 'lucide-react';
import { speak, stopSpeaking, ttsSupported } from '@/lib/speech';
import { cn } from '@/lib/utils';

/** Plays English text via browser TTS. Shows a hint if unsupported. */
export function SpeakButton({
  text,
  rate = 0.95,
  size = 'md',
  label,
  className,
  variant = 'ghost',
  onEnd,
}: {
  text: string;
  rate?: number;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
  variant?: 'ghost' | 'solid' | 'soft';
  onEnd?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const supported = ttsSupported();

  const play = useCallback(() => {
    if (!supported) return;
    setPlaying(true);
    speak(text, {
      rate,
      onEnd: () => {
        setPlaying(false);
        onEnd?.();
      },
    });
  }, [supported, text, rate, onEnd]);

  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  const icon = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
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
      disabled={!supported}
      title={supported ? (label || 'پخش صدا') : 'مرورگر تو از پخش صدا پشتیبانی نمی‌کند'}
      aria-label={label || 'پخش صدا'}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full transition-all active:scale-90',
        label ? 'w-auto px-4' : dims,
        size === 'sm' ? 'h-8' : size === 'lg' ? 'h-14' : 'h-10',
        variant === 'solid' && 'bg-brand-600 text-white shadow-md hover:bg-brand-700',
        variant === 'soft' && 'bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 dark:text-brand-300',
        variant === 'ghost' && 'bg-[var(--bg-soft)] text-brand-600 ring-1 ring-[var(--border)] hover:bg-brand-500/10 dark:text-brand-300',
        !supported && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      {playing ? <Loader2 className={cn(icon, 'animate-spin')} /> : <Volume2 className={icon} />}
      {label ? <span className="text-xs font-bold">{label}</span> : null}
    </button>
  );
}
