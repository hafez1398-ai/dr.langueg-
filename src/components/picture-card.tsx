'use client';

import { emojiFor } from '@/lib/emoji';
import { cn } from '@/lib/utils';

/** Emoji-based illustration tile used by visual lessons and vocabulary. */
export function PictureCard({
  imageKey,
  size = 'md',
  selected = false,
  state = 'idle',
  onClick,
  label,
  disabled,
  className,
}: {
  imageKey: string;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  state?: 'idle' | 'correct' | 'wrong';
  onClick?: () => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  const emoji = emojiFor(imageKey, '🖼️');
  const dims = size === 'sm' ? 'h-16 w-16 text-3xl' : size === 'lg' ? 'h-32 w-32 text-6xl' : 'h-24 w-24 text-5xl';
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      aria-label={label}
      className={cn(
        'relative grid place-items-center rounded-2xl border-2 bg-gradient-to-br from-brand-50 to-accent-50 transition-all dark:from-brand-950/40 dark:to-accent-950/30',
        dims,
        onClick && !disabled && 'cursor-pointer hover:-translate-y-1 hover:shadow-soft active:scale-95',
        selected && state === 'idle' && 'border-brand-500 ring-4 ring-brand-500/15',
        state === 'correct' && 'border-accent-500 bg-accent-500/10 ring-4 ring-accent-500/20',
        state === 'wrong' && 'border-rose-500 bg-rose-500/10 ring-4 ring-rose-500/20',
        !selected && state === 'idle' && 'border-[var(--border)]',
        disabled && 'opacity-70',
        className,
      )}
    >
      <span className="select-none leading-none" role="img" aria-label={label || imageKey}>{emoji}</span>
      {state === 'correct' ? (
        <span className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-accent-500 text-xs font-bold text-white shadow">✓</span>
      ) : null}
      {state === 'wrong' ? (
        <span className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-xs font-bold text-white shadow">✕</span>
      ) : null}
    </Comp>
  );
}
