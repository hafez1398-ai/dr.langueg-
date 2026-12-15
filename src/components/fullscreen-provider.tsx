'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { useToast } from '@/components/toast';

/**
 * Fullscreen support for the app itself.
 *
 * Only the app's own document (`document.documentElement`) is put into
 * fullscreen — never the host page / preview frame around it. State is always
 * derived from the browser (`fullscreenchange`), so exiting with Escape, F11
 * or a native exit button keeps the UI in sync. Nothing here throws: if the
 * browser (or an embedding frame) denies fullscreen, the app keeps working.
 */
interface FullscreenCtx {
  isFullscreen: boolean;
  supported: boolean;
  /** Resolves `true` when the request/exit was accepted by the browser. */
  toggle: () => Promise<boolean>;
}

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function currentFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FsDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function fullscreenAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FsDocument;
  const el = document.documentElement as FsElement;
  const hasApi =
    (typeof el.requestFullscreen === 'function' && doc.fullscreenEnabled !== false) ||
    (typeof el.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled !== false);
  return hasApi;
}

const Ctx = createContext<FullscreenCtx>({ isFullscreen: false, supported: false, toggle: async () => false });

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(fullscreenAvailable());
    const sync = () => setIsFullscreen(Boolean(currentFullscreenElement()));
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const toggle = useCallback(async (): Promise<boolean> => {
    if (typeof document === 'undefined') return false;
    const doc = document as FsDocument;
    const el = document.documentElement as FsElement;
    try {
      if (currentFullscreenElement()) {
        const exit = typeof doc.exitFullscreen === 'function' ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
        if (exit && typeof (exit as Promise<void>).then === 'function') await (exit as Promise<void>);
        return true;
      }
      if (typeof el.requestFullscreen === 'function') {
        const req = el.requestFullscreen({ navigationUI: 'hide' });
        if (req && typeof req.then === 'function') await req;
        return true;
      }
      if (typeof el.webkitRequestFullscreen === 'function') {
        const req = el.webkitRequestFullscreen();
        if (req && typeof req.then === 'function') await req;
        return true;
      }
    } catch {
      /* blocked by browser policy (e.g. sandboxed frame without allow-fullscreen) */
    }
    return false;
  }, []);

  return <Ctx.Provider value={{ isFullscreen, supported, toggle }}>{children}</Ctx.Provider>;
}

export function useFullscreen() {
  return useContext(Ctx);
}

const BASE_CLASS =
  'inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-[var(--bg-card)] text-[var(--fg-muted)] transition hover:text-brand-500';

export function FullscreenToggle({ className = '' }: { className?: string }) {
  const { isFullscreen, supported, toggle } = useFullscreen();
  const { info } = useToast();

  const label = isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه';

  const onClick = async () => {
    const ok = await toggle();
    if (!ok) {
      info(
        'تمام‌صفحه در دسترس نیست',
        'مرورگر یا قالب نمایش فعلی اجازهٔ تمام‌صفحه را نمی‌دهد. اگر برنامه را در یک قاب پیش‌نمایش می‌بینی، آن را در تب جدید باز کن.',
      );
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={supported ? label : 'تمام‌صفحه در این حالت پشتیبانی نمی‌شود'}
      aria-pressed={isFullscreen}
      aria-disabled={!supported}
      title={supported ? label : 'تمام‌صفحه در این حالت پشتیبانی نمی‌شود'}
      className={`${BASE_CLASS} ${supported ? '' : 'cursor-not-allowed opacity-50 hover:text-[var(--fg-muted)]'} ${className}`}
      data-fullscreen-toggle=""
      data-fullscreen-state={isFullscreen ? 'on' : 'off'}
    >
      {isFullscreen ? <Minimize className="h-[18px] w-[18px]" /> : <Maximize className="h-[18px] w-[18px]" />}
    </button>
  );
}
