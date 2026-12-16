'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

/**
 * Route-level error boundary (Persian). Catches render/data errors inside the
 * app tree; the user can retry without losing their session.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app-error]', error);
  }, [error]);

  return (
    <div dir="rtl" className="grid min-h-screen place-items-center bg-[var(--bg)] px-4">
      <div className="card w-full max-w-md p-8 text-center">
        <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-rose-500/10 text-rose-500">
          <AlertTriangle className="h-8 w-8" />
        </span>
        <h1 className="text-xl font-extrabold">مشکلی پیش آمد</h1>
        <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">
          در نمایش این صفحه خطایی رخ داد. پیشرفت یادگیری‌ات ذخیره شده است؛ می‌توانی دوباره تلاش کنی یا به داشبورد برگردی.
        </p>
        {error?.digest ? <p className="en mt-3 text-[10px] text-[var(--fg-subtle)]" dir="ltr">کد خطا: {error.digest}</p> : null}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button onClick={() => reset()} className="btn-primary flex-1">
            <RotateCcw className="h-4 w-4" /> تلاش دوباره
          </button>
          <Link href="/dashboard" className="btn-soft flex-1">
            <Home className="h-4 w-4" /> داشبورد
          </Link>
        </div>
      </div>
    </div>
  );
}
