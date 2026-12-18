'use client';

import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { useToast } from '@/components/toast';

/**
 * Header switch for the «پخش فارسی معنی» feature.
 *
 * One tap turns it on/off; the choice is stored per browser (localStorage) and
 * remembered across pages and sessions. When the browser has no Persian voice,
 * the button explains why the feature can't read aloud instead of pretending.
 */
export function PersianVoiceToggle({ className = '' }: { className?: string }) {
  const { enabled, available, supported, toggle } = usePersianVoice();
  const { info, error } = useToast();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const canAnnounce = mounted && supported;

  const onClick = () => {
    if (!supported) {
      error('پخش صدا پشتیبانی نمی‌شود', 'مرورگر تو از خواندن متن با صدا (Text-to-Speech) پشتیبانی نمی‌کند.');
      return;
    }
    if (!enabled && !available) {
      error('صدای فارسی در دسترس نیست', 'مرورگر تو هنوز صدای فارسی ندارد. در Chrome/Edge می‌توانی از تنظیمات سیستم یک صدای فارسی اضافه کنی؛ در همین حال دکمهٔ «بشنو» کنار معنی‌ها هم بی‌صدا می‌ماند.');
      return;
    }
    toggle();
    if (enabled) info('پخش فارسی معنی خاموش شد', 'دیگر معنی فارسی واژه‌ها به‌صورت خودکار خوانده نمی‌شود.');
    else info('پخش فارسی معنی روشن شد', 'از این پس هر واژه‌ای که انتخاب کنی، معنی فارسی‌اش خوانده می‌شود.');
  };

  const label = enabled ? 'پخش فارسی معنی: روشن' : 'پخش فارسی معنی: خاموش';
  const state = !mounted ? 'off' : !supported ? 'unsupported' : !available && !enabled ? 'no-voice' : enabled ? 'on' : 'off';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={enabled}
      data-persian-voice-toggle=""
      data-persian-voice-state={state}
      title={canAnnounce ? label : 'پخش فارسی معنی'}
      className={cn(
        'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border bg-[var(--bg-card)] px-2.5 text-[var(--fg-muted)] transition hover:text-brand-500',
        enabled && 'border-brand-400 bg-brand-500/10 text-brand-600 hover:text-brand-600 dark:text-brand-300',
        !supported && 'opacity-60',
        className,
      )}
    >
      {enabled ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px]" />}
      <span className="hidden text-[11px] font-bold sm:inline">فارسی</span>
      <span
        aria-hidden
        className={cn('inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors', enabled ? 'bg-brand-500' : 'bg-[var(--border)]')}
      >
        <span className={cn('h-3 w-3 rounded-full bg-white shadow transition-transform', enabled ? '-translate-x-3' : 'translate-x-0')} />
      </span>
    </button>
  );
}
