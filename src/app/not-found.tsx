import Link from 'next/link';
import { Compass, ArrowRight, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div dir="rtl" className="grid min-h-screen place-items-center bg-[var(--bg)] px-4">
      <div className="card w-full max-w-md p-8 text-center">
        <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-300">
          <Compass className="h-8 w-8" />
        </span>
        <p className="text-5xl font-black text-brand-600 dark:text-brand-300">۴۰۴</p>
        <h1 className="mt-3 text-xl font-extrabold">این صفحه پیدا نشد</h1>
        <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">
          ممکن است نشانی را اشتباه وارد کرده باشی یا این صفحه جابه‌جا شده باشد. نگران نباش؛ مسیرت گم نمی‌شود.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link href="/" className="btn-primary flex-1">
            <Home className="h-4 w-4" /> صفحهٔ اصلی
          </Link>
          <Link href="/dashboard" className="btn-soft flex-1">
            داشبورد یادگیری <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
