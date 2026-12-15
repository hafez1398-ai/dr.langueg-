'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, Maximize, Minimize, MonitorUp } from 'lucide-react';
import { Modal } from '@/components/ui';
import { getAuthToken } from '@/lib/auth-client';
import { buildStandaloneUrl, isSandboxPreviewOrigin, maskStandaloneUrl } from '@/lib/standalone-link';

/**
 * Fullscreen support for the app itself.
 *
 * Only the app's own document (`document.documentElement`) is put into
 * fullscreen — never the host page / preview frame around it. State is always
 * derived from the browser (`fullscreenchange`), so exiting with Escape, F11
 * or a native exit button keeps the UI in sync. Nothing here throws.
 *
 * Embedding rules (browser-enforced, not changeable from inside the app):
 * a frame can only call the Fullscreen API when the host iframe carries
 * `allowfullscreen` or `allow="fullscreen"` AND the parent's Permissions-Policy
 * permits `fullscreen` for this frame. `document.fullscreenEnabled` reflects that verdict:
 *  - true  → the browser allows fullscreen here (top-level or permitted embed):
 *            the button uses the native Fullscreen API, and on a rejection it
 *            never retries — it switches to the standalone-tab helper.
 *  - false → fullscreen is blocked. Inside an iframe we do NOT call
 *            `requestFullscreen()` at all (no repeated attempts); instead the
 *            button opens a guide that launches the app in a standalone tab
 *            (top-level, without the host UI), where fullscreen is real.
 */
interface FullscreenCtx {
  isFullscreen: boolean;
  /** Fullscreen API is permitted for this document (per browser). */
  supported: boolean;
  /** The app runs inside an iframe / preview pane. */
  embedded: boolean;
  /** True once the browser rejected an API call here (no more retries). */
  apiRejected: boolean;
  /** Resolves `true` when the request/exit was accepted by the browser. */
  toggle: () => Promise<boolean>;
  /** Button behaviour: native fullscreen when allowed, otherwise the guide. */
  onToggleClick: () => void;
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

function inIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    // Cross-origin parent: even reading window.top throws — we ARE embedded.
    return true;
  }
}

function fullscreenAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FsDocument;
  const el = document.documentElement as FsElement;
  return (
    (typeof el.requestFullscreen === 'function' && doc.fullscreenEnabled !== false) ||
    (typeof el.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled !== false)
  );
}

const Ctx = createContext<FullscreenCtx>({
  isFullscreen: false,
  supported: false,
  embedded: false,
  apiRejected: false,
  toggle: async () => false,
  onToggleClick: () => {},
});

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const [apiRejected, setApiRejected] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const rejectedRef = useRef(false);

  useEffect(() => {
    setEmbedded(inIframe());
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
      /* blocked by browser policy — remember it and never retry in a loop */
      rejectedRef.current = true;
      setApiRejected(true);
    }
    return false;
  }, []);

  const onToggleClick = useCallback(() => {
    if (isFullscreen) {
      void toggle();
      return;
    }
    // Only call the Fullscreen API when the browser says it is permitted here
    // and a previous attempt was not rejected (no repeated attempts).
    if (supported && !rejectedRef.current) {
      void toggle().then((ok) => {
        if (!ok) setGuideOpen(true);
      });
      return;
    }
    setGuideOpen(true);
  }, [isFullscreen, supported, toggle]);

  const value = useMemo<FullscreenCtx>(
    () => ({ isFullscreen, supported, embedded, apiRejected, toggle, onToggleClick }),
    [isFullscreen, supported, embedded, apiRejected, toggle, onToggleClick],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <StandaloneGuide open={guideOpen} onClose={() => setGuideOpen(false)} embedded={embedded || inIframe()} />
    </Ctx.Provider>
  );
}

export function useFullscreen() {
  return useContext(Ctx);
}

const BASE_CLASS =
  'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-[var(--bg-card)] text-[var(--fg-muted)] transition hover:text-brand-500';

export function FullscreenToggle({ className = '' }: { className?: string }) {
  const { isFullscreen, supported, embedded, apiRejected, onToggleClick, toggle } = useFullscreen();

  const nativeAvailable = supported && !apiRejected;

  let label: string;
  let hint: string;
  if (isFullscreen) {
    label = 'خروج از تمام‌صفحه';
    hint = 'خروج از تمام‌صفحه (Esc)';
  } else if (nativeAvailable) {
    label = 'تمام‌صفحه';
    hint = 'تمام‌صفحه (Esc برای خروج)';
  } else {
    label = 'تمام‌صفحه در تب جدید';
    hint = embedded
      ? 'این نسخه داخل قاب پیش‌نمایش است و مرورگر تمام‌صفحه را در آن مجاز نمی‌داند؛ نسخهٔ مستقل را در تب جدید باز کن'
      : 'تمام‌صفحه در این حالت مجاز نیست — راهنمای نسخهٔ مستقل را ببین';
  }

  const state = isFullscreen ? 'on' : nativeAvailable ? 'off' : embedded ? 'blocked-embedded' : 'unsupported';

  return (
    <button
      type="button"
      onClick={onToggleClick}
      aria-label={label}
      aria-pressed={isFullscreen}
      data-fullscreen-toggle=""
      data-fullscreen-state={state}
      data-fullscreen-mode={nativeAvailable || isFullscreen ? 'inline' : 'standalone'}
      data-fullscreen-embedded={embedded ? '1' : '0'}
      title={hint}
      className={`${BASE_CLASS} ${nativeAvailable || isFullscreen ? '' : 'text-brand-500 dark:text-brand-300'} ${className}`}
    >
      {isFullscreen ? <Minimize className="h-[18px] w-[18px]" /> : <Maximize className="h-[18px] w-[18px]" />}
      {!nativeAvailable && !isFullscreen ? (
        <span aria-hidden className="pointer-events-none absolute -left-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-[var(--bg-card)]" title="" />
      ) : null}
    </button>
  );
}

/**
 * The app's own public origin, resolved by the SERVER from the request + the
 * sandbox environment (`/api/app-url` → lib/app-origin.ts). This is the only
 * correct source for the standalone link: `window.location` inside a preview
 * host page belongs to the host page (the Arena workspace), not to the app —
 * opening a URL built from it lands on the Arena home page instead of the app.
 */
async function fetchAppOrigin(): Promise<string | null> {
  try {
    const res = await fetch('/api/app-url', { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) return null;
    const json: { ok?: boolean; data?: { origin?: string } } = await res.json();
    const origin = json?.ok && json.data?.origin ? String(json.data.origin) : '';
    return /^https?:\/\/[^\s/]+$/i.test(origin) ? origin : null;
  } catch {
    return null;
  }
}

function StandaloneGuide({ open, onClose, embedded }: { open: boolean; onClose: () => void; embedded: boolean }) {
  const [origin, setOrigin] = useState<string | null>(null);
  const [originLoading, setOriginLoading] = useState(false);
  const [originFailed, setOriginFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCopied(false);
    setCopyFailed(false);
    setPopupBlocked(false);
    setOriginLoading(true);
    setOriginFailed(false);
    fetchAppOrigin()
      .then((o) => {
        if (cancelled) return;
        setOrigin(o);
        setOriginFailed(!o);
      })
      .finally(() => {
        if (!cancelled) setOriginLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Requirement: the standalone URL opens the app's dashboard directly (never a host/Arena page).
  const href = useMemo(() => buildStandaloneUrl({ origin, pathname: '/dashboard', token: getAuthToken() }), [origin]);
  const sandboxPreview = useMemo(() => isSandboxPreviewOrigin(origin), [origin]);

  // Open the standalone app in a new tab. In a sandboxed preview frame without
  // `allow-popups` the browser blocks this — surface the copy-link fallback
  // instead of failing silently.
  const openStandalone = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (!href) return;
    let w: Window | null = null;
    try {
      w = window.open(href, '_blank');
    } catch {
      w = null;
    }
    if (w) {
      try {
        w.opener = null;
      } catch {
        /* cross-origin opener — nothing to clear */
      }
      setPopupBlocked(false);
    } else {
      // Popup blocked: try the browser's own anchor navigation as a second chance.
      try {
        const a = document.createElement('a');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } catch {
        /* ignore */
      }
      setPopupBlocked(true);
    }
  };

  const masked = useMemo(() => maskStandaloneUrl(href), [href]);

  const copy = async () => {
    if (!href) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(href);
      ok = true;
    } catch {
      // Clipboard API blocked (sandboxed frame) — fall back to selecting the input.
      try {
        inputRef.current?.focus();
        inputRef.current?.select();
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    setCopyFailed(!ok);
    if (ok) setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تمام‌صفحه در نسخهٔ مستقل"
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm">
            بستن
          </button>
          <a
            href={href || undefined}
            target="_blank"
            rel="noopener noreferrer"
            onClick={openStandalone}
            aria-disabled={!href}
            className={`btn-primary btn-sm ${href ? '' : 'pointer-events-none opacity-50'}`}
            data-standalone-open=""
          >
            <ExternalLink className="h-4 w-4" /> باز کردن در تب جدید
          </a>
        </>
      }
    >
      <div className="space-y-4 text-sm leading-7 text-[var(--fg)]">
        {embedded ? (
          <div>
            <p className="font-semibold">چرا تمام‌صفحه در این قاب کار نمی‌کند؟</p>
            <p className="mt-1 text-[var(--fg-muted)]">
              LINGUA AI داخل یک قاب پیش‌نمایش (iframe) باز شده و مرورگر تمام‌صفحه را در این قاب مجاز ندانسته است
              (<span className="ltr text-xs">document.fullscreenEnabled = false</span>). مرورگر اجازهٔ تمام‌صفحه را فقط وقتی
              به یک قاب می‌دهد که صفحهٔ میزبان هر دو شرط را رعایت کند:
            </p>
            <ul className="mt-2 list-disc space-y-1 pr-5 text-[var(--fg-muted)]">
              <li>
                ویژگی <code className="ltr rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">allowfullscreen</code> یا{' '}
                <code className="ltr rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">allow=&quot;fullscreen&quot;</code> روی خود iframe
              </li>
              <li>
                مجوز <code className="ltr rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">fullscreen</code> در سیاست{' '}
                <span className="ltr">Permissions-Policy</span> صفحهٔ میزبان
              </li>
            </ul>
            <p className="mt-2 text-[var(--fg-muted)]">
              این دو مورد از داخل برنامه قابل تغییر نیستند؛ بنابراین برنامه در همین قاب دیگر درخواست تمام‌صفحه نمی‌فرستد
              و به‌جای آن نسخهٔ مستقل را در تب جدید ارائه می‌دهد.
            </p>
          </div>
        ) : (
          <div>
            <p className="font-semibold">تمام‌صفحه در این حالت مجاز نیست</p>
            <p className="mt-1 text-[var(--fg-muted)]">
              مرورگر یا سیاست <span className="ltr">Permissions-Policy</span> این صفحه مجوز fullscreen را نپذیرفت. می‌توانی
              نسخهٔ مستقل را در تب جدید باز کنی.
            </p>
          </div>
        )}

        <div className="rounded-2xl border bg-[var(--bg-soft)] p-4">
          <p className="flex items-center gap-2 font-semibold">
            <MonitorUp className="h-4 w-4 text-brand-500" /> نسخهٔ مستقل در تب جدید (بدون رابط پلتفرم میزبان)
          </p>
          <p className="mt-1 text-[var(--fg-muted)]">
            در تب جدید، LINGUA AI به‌صورت مستقل (top-level) باز می‌شود؛ نشست فعلی‌ات به‌طور خودکار منتقل می‌شود و دکمهٔ
            تمام‌صفحهٔ واقعی همراه با خروج با کلید Esc در همان‌جا فعال است.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={href || undefined}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openStandalone}
              aria-disabled={!href}
              className={`btn-primary btn-sm ${href ? '' : 'pointer-events-none opacity-50'}`}
              data-standalone-open=""
            >
              <ExternalLink className="h-4 w-4" /> باز کردن در تب جدید
            </a>
            <button type="button" onClick={copy} disabled={!href} className="btn-ghost btn-sm" data-standalone-copy="">
              {copied ? <Check className="h-4 w-4 text-accent-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'کپی شد' : 'کپی لینک'}
            </button>
          </div>
          {originLoading ? (
            <p className="mt-3 flex items-center gap-2 text-xs text-[var(--fg-muted)]" data-standalone-loading="">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> در حال ساخت لینک مستقیم نسخهٔ مستقل…
            </p>
          ) : originFailed ? (
            <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs leading-5 text-rose-700 dark:text-rose-400" data-standalone-error="">
              آدرس مستقیم برنامه از سرور دریافت نشد. اتصال را بررسی کن و دوباره روی دکمهٔ تمام‌صفحه بزن.
            </p>
          ) : (
            <>
              <input
                ref={inputRef}
                readOnly
                dir="ltr"
                value={href}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="لینک نسخهٔ مستقل"
                data-standalone-url=""
                className="input mt-3 text-xs ltr"
              />
              {popupBlocked ? (
                <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs leading-5 text-amber-700 dark:text-amber-400" data-standalone-popup-blocked="">
                  مرورگر یا قاب میزبان باز کردن تب جدید را مسدود کرد. لینک را با دکمهٔ «کپی لینک» کپی کن و در تب جدید مرورگر
                  بچسبان — نسخهٔ مستقل با همان نشست باز می‌شود.
                </p>
              ) : copyFailed ? (
                <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs leading-5 text-amber-700 dark:text-amber-400" data-standalone-copy-failed="">
                  دسترسی به کلیپ‌بورد در این قاب ممکن نیست. متن کادر بالا را انتخاب و کپی کن، یا از دکمهٔ «باز کردن در تب
                  جدید» استفاده کن.
                </p>
              ) : (
                <p className="mt-2 text-xs leading-5 text-[var(--fg-subtle)]">
                  اگر مرورگر پنجرهٔ جدید را باز نکرد، از دکمهٔ «کپی لینک» استفاده کن و آدرس را در تب جدید مرورگر بچسبان.
                </p>
              )}
              <p className="mt-1 break-all text-[11px] text-[var(--fg-subtle)] ltr" dir="ltr" aria-hidden>
                {masked}
              </p>
              {sandboxPreview ? (
                <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs leading-5 text-amber-700 dark:text-amber-400" data-standalone-sandbox-preview="">
                  این آدرس، دامنهٔ پیش‌نمایش سندباکس است (<span className="ltr">*.e2b.app</span>). اگر در مرورگر عادی ۴۰۳ دیدی، یعنی
                  دسترسی عمومی به این سندباکس بسته است؛ در این حالت برای نسخهٔ مستقل دائمی، برنامه را روی دامنهٔ خودش اجرا کن
                  (راهنما در README — بخش «نسخهٔ مستقل») و <span className="ltr text-[11px]">APP_PUBLIC_URL</span> را برابر همان دامنه بگذار.
                </p>
              ) : null}
            </>
          )}
        </div>

        {embedded ? (
          <details className="rounded-2xl border border-dashed p-4 text-xs leading-6 text-[var(--fg-muted)]" data-standalone-policy-note="">
            <summary className="cursor-pointer font-semibold text-[var(--fg)]">
              اگر میزبان قاب بخواهد تمام‌صفحه را داخل همان قاب فعال کند (تنظیم سمت پلتفرم)
            </summary>
            <p className="mt-2">روی iframe این‌ها باید اضافه شود:</p>
            <pre className="ltr mt-2 overflow-x-auto rounded-xl bg-black/5 p-3 text-[11px] leading-5 dark:bg-white/10" dir="ltr">
{`<iframe
  src="..."
  allow="fullscreen"
  allowfullscreen>
</iframe>`}
            </pre>
            <p className="mt-2">و هدر پاسخ صفحهٔ میزبان نباید fullscreen را مسدود کرده باشد؛ یا صریحاً:</p>
            <pre className="ltr mt-2 overflow-x-auto rounded-xl bg-black/5 p-3 text-[11px] leading-5 dark:bg-white/10" dir="ltr">
{`Permissions-Policy: fullscreen=(self "https://<app-domain>")`}
            </pre>
            <p className="mt-2">
              بدون این تنظیمات هیچ برنامه‌ای داخل آن قاب نمی‌تواند Fullscreen API را اجرا کند — این محدودیت مرورگر است،
              نه باگ LINGUA AI.
            </p>
          </details>
        ) : null}
      </div>
    </Modal>
  );
}
