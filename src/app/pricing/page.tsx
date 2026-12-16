'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ArrowLeft, Sparkles } from 'lucide-react';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-provider';
import { FullscreenToggle } from '@/components/fullscreen-provider';
import { apiGet } from '@/lib/client-api';
import { toPersianDigits } from '@/lib/persian';

interface Plan { id: string; nameFa: string; priceToman: number; durationDays: number; features: string[] }

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [plansEnabled, setPlansEnabled] = useState(true);

  useEffect(() => {
    apiGet<{ features?: { showPricing?: boolean } }>('/api/site-config')
      .then((d) => setPlansEnabled(d.features?.showPricing !== false))
      .catch(() => {});
    apiGet<{ plans: Plan[] }>('/api/plans')
      .then((d) => setPlans(d.plans))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <header className="sticky top-0 z-40 border-b bg-[var(--bg-soft)]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo size="md" href="/" />
          <div className="flex items-center gap-2">
            <FullscreenToggle />
            <ThemeToggle />
            <Link href="/login" className="btn-ghost btn-sm">ورود</Link>
            <Link href="/register" className="btn-primary btn-sm">شروع رایگان</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300"><Sparkles className="h-3.5 w-3.5" /> طرح‌های اشتراک</span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">سرمایه‌گذاری روی آیندهٔ انگلیسی‌ات</h1>
          <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">با طرح رایگان شروع کن و هر زمان خواستی امکانات پیشرفته را فعال کن.</p>
        </div>

        {loading ? (
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-80" />)}
          </div>
        ) : !plansEnabled ? (
          <div className="card mx-auto mt-12 max-w-lg p-8 text-center">
            <h2 className="text-lg font-extrabold">صفحهٔ طرح‌ها غیرفعال است</h2>
            <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">طرح‌های اشتراک در حال حاضر توسط مدیر سامانه پنهان شده‌اند. می‌توانی از طرح رایگان استفاده کنی.</p>
            <Link href="/" className="btn-soft mt-4 inline-flex">بازگشت به صفحهٔ اصلی</Link>
          </div>
        ) : (
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {plans.map((p) => {
              const featured = p.id === 'pro';
              return (
                <div key={p.id} className={`card relative flex flex-col p-6 ${featured ? 'border-brand-500 ring-2 ring-brand-500/20' : ''}`}>
                  {featured ? (
                    <span className="absolute -top-3 right-6 rounded-full bg-gradient-to-l from-brand-600 to-accent-500 px-3 py-1 text-[11px] font-bold text-white shadow-glow">پیشنهاد ما</span>
                  ) : null}
                  <h2 className="text-lg font-extrabold">{p.nameFa}</h2>
                  <div className="mt-3 flex items-end gap-1">
                    {p.priceToman === 0 ? (
                      <span className="text-3xl font-black text-accent-600 dark:text-accent-400">رایگان</span>
                    ) : (
                      <>
                        <span className="text-3xl font-black text-[var(--fg)]">{toPersianDigits(p.priceToman.toLocaleString('en-US'))}</span>
                        <span className="mb-1 text-xs text-[var(--fg-muted)]">تومان / {toPersianDigits(p.durationDays)} روز</span>
                      </>
                    )}
                  </div>
                  <ul className="mt-5 flex-1 space-y-2.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-[var(--fg-muted)]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" /> {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/register" className={`mt-6 w-full ${featured ? 'btn-primary' : 'btn-ghost'}`}>
                    شروع کن <ArrowLeft className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 rounded-2xl border border-dashed p-5 text-center text-xs leading-6 text-[var(--fg-muted)]">
          پرداخت آنلاین در نسخهٔ پایه فعال نیست؛ برای فعال‌سازی اشتراک با مدیر سیستم تماس بگیرید. مدیریت طرح‌ها از پنل مدیریت انجام می‌شود.
        </div>
      </main>
    </div>
  );
}
