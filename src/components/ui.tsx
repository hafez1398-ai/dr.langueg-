'use client';

import { cn } from '@/lib/utils';
import { toPersianDigits } from '@/lib/persian';
import { X, Loader2 } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

export function ProgressBar({ value, className, color, showLabel = false }: { value: number; className?: string; color?: string; showLabel?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('relative h-2 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10', className)}>
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{ width: `${v}%`, background: color || 'linear-gradient(90deg, #4562f0, #12b98f)' }}
      />
      {showLabel ? <span className="absolute inset-0 grid place-items-center text-[9px] font-bold text-white mix-blend-difference">{toPersianDigits(Math.round(v))}٪</span> : null}
    </div>
  );
}

export function ProgressRing({
  value, size = 88, stroke = 8, color = '#4562f0', trackColor, children, label,
}: { value: number; size?: number; stroke?: number; color?: string; trackColor?: string; children?: ReactNode; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (v / 100) * c;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label || `${Math.round(v)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor || 'rgba(120,130,170,.18)'} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={offset} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children ?? <span className="text-sm font-bold">{toPersianDigits(Math.round(v))}٪</span>}</div>
    </div>
  );
}

export function Avatar({ name, color = '#4562f0', size = 40, className }: { name: string; color?: string; size?: number; className?: string }) {
  const initials = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('');
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-bold text-white', className)}
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${color}, ${color}cc)`, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials || '؟'}
    </span>
  );
}

export function StatCard({ icon, label, value, hint, color = '#4562f0', delay = 0 }: { icon: ReactNode; label: string; value: ReactNode; hint?: string; color?: string; delay?: number }) {
  return (
    <div className="card hover-lift animate-fade-up p-4 sm:p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[var(--fg-muted)]">{label}</p>
          <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--fg)]">{value}</p>
          {hint ? <p className="mt-1 text-[11px] text-[var(--fg-subtle)]">{hint}</p> : null}
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: `${color}1a`, color }}>
          {icon}
        </span>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md', footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const width = size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-2xl' : size === 'xl' ? 'max-w-4xl' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className={cn('relative z-10 max-h-[92vh] w-full overflow-hidden rounded-t-3xl border bg-[var(--bg-card)] shadow-2xl animate-slide-up sm:rounded-3xl', width)}>
        {title ? (
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h3 className="text-base font-bold text-[var(--fg)]">{title}</h3>
            <button onClick={onClose} className="rounded-lg p-1.5 text-[var(--fg-muted)] transition hover:bg-black/5 dark:hover:bg-white/10" aria-label="بستن">
              <X className="h-5 w-5" />
            </button>
          </div>
        ) : null}
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed px-6 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-500/10 text-brand-500">{icon}</span>
      <h3 className="text-base font-bold text-[var(--fg)]">{title}</h3>
      {description ? <p className="max-w-sm text-sm leading-6 text-[var(--fg-muted)]">{description}</p> : null}
      {action}
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className)} />;
}

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        {icon ? <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-glow">{icon}</span> : null}
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[var(--fg)] sm:text-2xl">{title}</h1>
          {subtitle ? <p className="mt-0.5 text-sm text-[var(--fg-muted)]">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: Array<{ id: T; label: string; icon?: ReactNode }>; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-1 rounded-2xl border bg-[var(--bg-soft)] p-1', className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm',
            value === t.id ? 'bg-[var(--bg-card)] text-brand-600 shadow-sm dark:text-brand-300' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]',
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function LevelBadge({ level, className }: { level: string; className?: string }) {
  const colors: Record<string, string> = {
    A1: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    A2: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    B1: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    B2: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    C1: 'bg-pink-500/15 text-pink-600 dark:text-pink-400',
    C2: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  };
  return <span className={cn('badge', colors[level] || colors.A1, className)}>{level}</span>;
}
