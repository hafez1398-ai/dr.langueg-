'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, UserPlus, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/logo';
import { useToast } from '@/components/toast';
import { apiGet } from '@/lib/client-api';
import { setAuthToken, checkSessionDetailed } from '@/lib/auth-client';
import { TokenRedirect } from '@/components/token-redirect';
import { FullscreenToggle } from '@/components/fullscreen-provider';

const GOALS = [
  { id: 'conversation', label: 'مکالمهٔ روزمره', emoji: '💬' },
  { id: 'travel', label: 'سفر و گردش', emoji: '✈️' },
  { id: 'work', label: 'کار و حرفه', emoji: '💼' },
  { id: 'exam', label: 'آزمون و تحصیل', emoji: '🎓' },
  { id: 'academic', label: 'پژوهش و مطالعه', emoji: '📚' },
];

const GOALS_LIST = [
  'تعیین سطح هوشمند ۷ مهارتی در ۸ دقیقه',
  'برنامهٔ روزانهٔ اختصاصی بر اساس سطح و هدف تو',
  'آزمایشگاه مکالمه و تلفظ با هوش مصنوعی',
  'مرور فاصله‌دار واژگان با الگوریتم SM-2',
];

export default function RegisterPage() {
  const router = useRouter();
  const { error: toastError, success, clear: clearToasts } = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', goal: 'conversation', dailyGoalMinutes: 15 });
  const [show, setShow] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => { apiGet<{ registrationOpen: boolean }>('/api/site-config').then((d) => setClosed(d.registrationOpen === false)).catch(() => {}); }, []);
  const [loading, setLoading] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);
  // Synchronous lock: `loading` state updates asynchronously, so a fast double
  // submit (click + Enter) could fire two register calls — the first succeeds
  // (201) and the second fails with 409 "email already registered", showing an
  // error even though the account was just created.
  const submittingRef = useRef(false);

  const pwValid = form.password.length >= 8 && /[A-Za-z]/.test(form.password) && /[0-9]/.test(form.password);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (form.name.trim().length < 2) return toastError('نام نامعتبر', 'نامت را کامل وارد کن.');
    if (!pwValid) return toastError('رمز عبور ضعیف', 'رمز باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.');
    submittingRef.current = true;
    clearToasts();
    setEmailTaken(false);
    setLoading(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      let res: Response;
      try {
        res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(form),
          signal: ctrl.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      let json: { ok?: boolean; error?: string; data?: { token?: string } } | null = null;
      try { json = await res.json(); } catch { json = null; }
      if (!res.ok || !json?.ok) {
        if (res.status === 409) setEmailTaken(true);
        throw new Error(json?.error || 'ثبت‌نام ناموفق بود.');
      }
      if (json.data?.token) setAuthToken(json.data.token);
      const check = await checkSessionDetailed();
      if (check.state !== 'ok') {
        console.error('[register] session verification failed:', check);
        throw new Error('حساب ساخته شد، اما اتصال نشست برقرار نشد. لطفاً از صفحهٔ ورود وارد شو.');
      }
      clearToasts();
      success('حسابت ساخته شد! 🎉', 'حالا بیا سطحت را مشخص کنیم.');
      submittingRef.current = true; // keep locked until the page changes
      let storageWorks = false;
      try {
        window.sessionStorage.setItem('__lingua_probe', '1');
        window.sessionStorage.removeItem('__lingua_probe');
        storageWorks = true;
      } catch {
        storageWorks = false;
      }
      if (storageWorks) window.location.replace('/placement');
      else router.push('/placement');
    } catch (err) {
      const msg = err instanceof Error && err.name === 'AbortError' ? 'پاسخ سرور بیش از حد طول کشید. دوباره تلاش کن.' : (err instanceof Error ? err.message : 'خطای ناشناخته');
      toastError('ثبت‌نام ناموفق', msg);
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <TokenRedirect to="/dashboard" />
      <div className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Logo size="md" href="/" />
            <div className="flex items-center gap-2">
              <FullscreenToggle />
              <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-muted)] hover:text-brand-600">
                بازگشت <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">ساخت حساب کاربری</h1>
          <p className="mt-1.5 text-sm text-[var(--fg-muted)]">رایگان شروع کن؛ فقط چند ثانیه طول می‌کشد.</p>

          {closed ? (
            <div className="mt-7 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm leading-7 text-amber-800 dark:text-amber-200">
              <p className="font-bold">ثبت‌نام موقتاً بسته است 🛠️</p>
              <p className="mt-1 text-xs leading-6 text-[var(--fg-muted)]">مدیر سیستم ثبت‌نام کاربران جدید را موقتاً غیرفعال کرده است. اگر از قبل حساب داری وارد شو؛ در غیر این صورت کمی بعد دوباره سر بزن.</p>
              <Link href="/login" className="btn-primary mt-4 w-full">ورود به حساب موجود</Link>
            </div>
          ) : (
          <form className="mt-7 space-y-4" onSubmit={submit}>
            <div>
              <label className="label" htmlFor="name">نام و نام خانوادگی</label>
              <input id="name" className="input" placeholder="مثلاً: علی محمدی" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
            </div>
            <div>
              <label className="label" htmlFor="email">ایمیل</label>
              <input id="email" type="email" className={`input en-block ${emailTaken ? 'border-rose-400 focus:border-rose-500' : ''}`} dir="ltr" placeholder="you@example.com" value={form.email} onChange={(e) => { setForm({ ...form, email: e.target.value }); if (emailTaken) setEmailTaken(false); }} autoComplete="email" />
              {emailTaken ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[.07] px-3 py-2 text-[11px] leading-6 text-rose-700 dark:text-rose-300">
                  <span>
                    این ایمیل قبلاً حساب دارد. اگر همان حساب مال توست، وارد شو — اگر نه، یک ایمیل دیگر بنویس.
                  </span>
                  <Link href={`/login?email=${encodeURIComponent(form.email.trim())}`} className="shrink-0 rounded-lg bg-rose-500/15 px-2.5 py-1 font-bold text-rose-700 transition hover:bg-rose-500/25 dark:text-rose-200">
                    رفتن به صفحهٔ ورود ←
                  </Link>
                </div>
              ) : null}
            </div>
            <div>
              <label className="label" htmlFor="password">رمز عبور</label>
              <div className="relative">
                <input id="password" type={show ? 'text' : 'password'} className="input en-block pl-11" dir="ltr" placeholder="حداقل ۸ کاراکتر با حرف و عدد" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] hover:text-brand-500" aria-label="نمایش رمز">
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-2 flex gap-2 text-[11px]">
                <span className={form.password.length >= 8 ? 'text-accent-600 dark:text-accent-400' : 'text-[var(--fg-subtle)]'}>۸ کاراکتر</span>
                <span className={/[A-Za-z]/.test(form.password) ? 'text-accent-600 dark:text-accent-400' : 'text-[var(--fg-subtle)]'}>حرف</span>
                <span className={/[0-9]/.test(form.password) ? 'text-accent-600 dark:text-accent-400' : 'text-[var(--fg-subtle)]'}>عدد</span>
              </div>
            </div>

            <div>
              <label className="label">هدف اصلی‌ات از یادگیری انگلیسی چیست؟</label>
              <div className="flex flex-wrap gap-2">
                {GOALS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setForm({ ...form, goal: g.id })}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${form.goal === g.id ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-300' : 'text-[var(--fg-muted)] hover:border-brand-300'}`}
                  >
                    <span>{g.emoji}</span> {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">هدف روزانه‌ات چقدر باشد؟</label>
              <div className="grid grid-cols-5 gap-2">
                {[10, 15, 20, 30, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForm({ ...form, dailyGoalMinutes: m })}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${form.dailyGoalMinutes === m ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-300' : 'text-[var(--fg-muted)] hover:border-brand-300'}`}
                  >
                    {m} دقیقه
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full text-base">
              {loading ? 'در حال ساخت حساب...' : <><UserPlus className="h-4 w-4" /> ساخت حساب و شروع</>}
            </button>
          </form>
          )}

          <p className="mt-6 text-center text-sm text-[var(--fg-muted)]">
            قبلاً ثبت‌نام کرده‌ای؟{' '}
            <Link href="/login" className="font-bold text-brand-600 hover:underline dark:text-brand-300">وارد شو</Link>
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-accent-600 via-brand-600 to-brand-800 lg:block">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 30% 30%, white 1px, transparent 1px), radial-gradient(circle at 70% 70%, white 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
        <div className="relative flex h-full flex-col justify-center px-14 text-white">
          <h2 className="text-3xl font-black leading-[1.4]">مسیر تو، از همین امروز</h2>
          <p className="mt-4 max-w-md text-sm leading-8 text-white/85">بعد از ثبت‌نام، آزمون تعیین سطح را انجام می‌دهی و سیستم بلافاصله برنامهٔ اختصاصی‌ات را می‌سازد.</p>
          <div className="mt-8 space-y-3">
            {GOALS_LIST.map((t) => (
              <div key={t} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm backdrop-blur">
                <CheckCircle2 className="h-4 w-4 text-gold-400" /> {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
