import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ size = 'md', href = '/', withText = true, className }: { size?: 'sm' | 'md' | 'lg'; href?: string | null; withText?: boolean; className?: string }) {
  const box = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const text = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-xl';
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
          <span className={cn('en-block font-extrabold tracking-tight text-[var(--fg)]', text)} style={{ fontFamily: "'Inter Variable', sans-serif" }}>
            LINGUA<span className="text-brand-500"> AI</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-[var(--fg-muted)]">اکوسیستم هوشمند یادگیری انگلیسی</span>
        </span>
      ) : null}
    </span>
  );
  if (!href) return inner;
  return (
    <Link href={href} className="inline-flex" aria-label="LINGUA AI">
      {inner}
    </Link>
  );
}
