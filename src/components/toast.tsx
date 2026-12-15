'use client';

import { createContext, useCallback, useContext, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}
interface ToastCtx {
  toast: (kind: ToastKind, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  /** Dismiss everything (e.g. when the user retries a form so stale errors don't linger). */
  clear: () => void;
}

const Ctx = createContext<ToastCtx>({
  toast: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
  clear: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => setItems((prev) => prev.filter((t) => t.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  // An error toast belongs to the action/page that produced it. When the route
  // changes (e.g. register success → /placement via SPA navigation), drop stale
  // errors so an old "email already registered" can never sit next to a fresh
  // success message on the new page (success toasts stay visible).
  const pathname = usePathname();
  useEffect(() => {
    setItems((prev) => prev.filter((t) => t.kind !== 'error'));
  }, [pathname]);

  const toast = useCallback(
    (kind: ToastKind, title: string, message?: string) => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-3), { id, kind, title, message }]);
      setTimeout(() => remove(id), 4500);
    },
    [remove],
  );

  return (
    <Ctx.Provider
      value={{
        toast,
        success: (t, m) => toast('success', t, m),
        error: (t, m) => toast('error', t, m),
        info: (t, m) => toast('info', t, m),
        clear,
      }}
    >
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onClose={() => remove(t.id)} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setShow(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const icon =
    item.kind === 'success' ? <CheckCircle2 className="h-5 w-5 text-accent-500" /> : item.kind === 'error' ? <AlertCircle className="h-5 w-5 text-rose-500" /> : <Info className="h-5 w-5 text-brand-500" />;
  const border = item.kind === 'success' ? 'border-accent-500/30' : item.kind === 'error' ? 'border-rose-500/30' : 'border-brand-500/30';

  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border ${border} bg-[var(--bg-card)] p-4 shadow-soft transition-all duration-300 ${show ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}
    >
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1 text-right">
        <p className="text-sm font-semibold text-[var(--fg)]">{item.title}</p>
        {item.message ? <p className="mt-0.5 text-xs leading-5 text-[var(--fg-muted)]">{item.message}</p> : null}
      </div>
      <button onClick={onClose} className="shrink-0 rounded-lg p-1 text-[var(--fg-subtle)] transition hover:bg-black/5 dark:hover:bg-white/10" aria-label="بستن">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function useToast() {
  return useContext(Ctx);
}
