'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, LogIn, Sparkles, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/logo';
import { useToast } from '@/components/toast';
import { setAuthToken, checkSessionDetailed } from '@/lib/auth-client';
import { TokenRedirect } from '@/components/token-redirect';
import { FullscreenToggle } from '@/components/fullscreen-provider';

const DEMO = [
  { email: 'student@lingua.ai', password: 'Student@12345', label: 'زبان‌آموز نمونه', color: '#8b5cf6' },
  { email: 'teacher@lingua.ai', password: 'Teacher@12345', label: 'معلم نمونه', color: '#12b98f' },
  { email: 'admin@lingua.ai', password: 'Admin@12345', label: 'مدیر سیستم', color: '#4562f0' },
];

export default function LoginPage() {
  const router = useRouter();
  const { error: toastError, success, clear: clearToasts } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  // Synchronous lock: state updates are async, so a fast double submit could
  // fire two login calls and race each other's responses.
  const submittingRef = useRef(false);

  // Prefill the email when arriving from register ("این ایمیل قبلاً ثبت شده" → ورود).
  useEffect(() => {
    try {
      const prefill = new URLSearchParams(window.location.search).get('email');
      if (prefill) setEmail(prefill);
    } catch {
      /* ignore */
    }
  }, []);

  const submit = async (e: React.FormEvent, creds?: { email: string; password: string }) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const em = creds?.email ?? email;
    const pw = creds?.password ?? password;
    if (!em || !pw) {
      toastError('اطلاعات ناقص', 'ایمیل و رمز عبور را وارد کن.');
      return;
    }
    submittingRef.current = true;
    clearToasts();
    setLoading(true);
    try {
      // Abort a stuck request instead of leaving the button spinning forever.
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      let res: Response;
      try {
        res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ email: em, password: pw }),
          signal: ctrl.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      let json: { ok?: boolean; error?: string; data?: { id: number; role: string; name: string; token?: string } } | null = null;
      try { json = await res.json(); } catch { json = null; }
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'ایمیل یا رمز عبور نادرست است.');
      }

      // Keep the session token as a cookie-less fallback (works even when the
      // browser blocks the HttpOnly cookie inside embedded/private contexts).
      if (json.data?.token) setAuthToken(json.data.token);

      // Verify the session really works: via the cookie OR via the token
      // (multiple carriers, cache-bypassing — see checkSessionDetailed).
      // One extra retry absorbs a transient network hiccup.
      let check = await checkSessionDetailed();
      if (check.state !== 'ok') {
        await new Promise((r) => setTimeout(r, 600));
        check = await checkSessionDetailed();
      }
      if (check.state !== 'ok') {
        // Include the transport/http status so the cause is visible in the toast
        // and the console (0 = network failure, 401 = token rejected, 5xx = server).
        console.error('[login] session verification failed:', check);
        const code = check.status === 0 ? 'خطای شبکه' : `کد ${check.status}`;
        throw new Error(`اتصال نشست برقرار نشد (${code}). لطفاً دوباره تلاش کن؛ اگر مشکل ادامه داشت، صفحه را در تب جدید باز کن.`);
      }

      clearToasts();
      success('خوش آمدی!', 'در حال ورود به داشبورد...');
      const params = new URLSearchParams(window.location.search);
      const next = params.get('next');
      const dest = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
      // When storage works, a full navigation reliably carries the session (cookie or
      // stored token). If storage is blocked (sandboxed iframe), the token lives only
      // in memory — use SPA navigation so it isn't lost on reload.
      let storageWorks = false;
      try {
        window.sessionStorage.setItem('__lingua_probe', '1');
        window.sessionStorage.removeItem('__lingua_probe');
        storageWorks = true;
      } catch {
        storageWorks = false;
      }
      if (storageWorks) window.location.replace(dest);
      else router.push(dest);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطای ناشناخته';
      toastError('ورود ناموفق', err instanceof Error && err.name === 'AbortError' ? 'پاسخ سرور بیش از حد طول کشید. دوباره تلاش کن.' : msg);
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <TokenRedirect to="/dashboard" />
      {/* Form */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Logo size="md" href="/" />
            <div className="flex items-center gap-2">
              <FullscreenToggle />
              <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-muted)] hover:text-brand-600">
                بازگشت به صفحه اصلی <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">خوش برگشتی! 👋</h1>
          <p className="mt-1.5 text-sm text-[var(--fg-muted)]">برای ادامهٔ یادگیری وارد حساب کاربری‌ات شو.</p>

          <form className="mt-7 space-y-4" onSubmit={(e) => submit(e)}>
            <div>
              <label className="label" htmlFor="email">ایمیل</label>
              <input id="email" type="email" className="input en-block" dir="ltr" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="password">رمز عبور</label>
              <div className="relative">
                <input id="password" type={show ? 'text' : 'password'} className="input en-block pl-11" dir="ltr" placeholder="••••••••" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] hover:text-brand-500" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full text-base">
              {loading ? 'در حال ورود...' : <><LogIn className="h-4 w-4" /> ورود به حساب</>}
            </button>
          </form>

          <div className="mt-8 rounded-2xl border border-dashed p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[var(--fg-muted)]"><Sparkles className="h-3.5 w-3.5 text-brand-500" /> حساب‌های نمایشی برای تست سریع</p>
            <div className="grid gap-2">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  disabled={loading}
                  onClick={(e) => submit(e, d)}
                  className="flex items-center justify-between rounded-xl border bg-[var(--bg-soft)] px-3 py-2 text-xs transition hover:border-brand-300 disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                    {d.label}
                  </span>
                  <span className="en text-[10px] text-[var(--fg-subtle)]" dir="ltr">{d.email}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-[var(--fg-muted)]">
            حساب نداری؟{' '}
            <Link href="/register" className="font-bold text-brand-600 hover:underline dark:text-brand-300">ثبت‌نام رایگان</Link>
          </p>
        </div>
      </div>

      {/* Decorative panel */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-accent-600 lg:block">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 60%, white 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
        <div className="relative flex h-full flex-col justify-center px-14 text-white">
          <h2 className="text-3xl font-black leading-[1.4]">یادگیری انگلیسی،<br />به هوشمندی فکر کردن</h2>
          <p className="mt-4 max-w-md text-sm leading-8 text-white/85">
            هر روز یک برنامهٔ اختصاصی، معلم هوشمند، آزمایشگاه مکالمه و تلفظ، و مرور فاصله‌دار — همه در یک اکوسیستم.
          </p>
          <div className="mt-8 space-y-3">
            {['تعیین سطح ۷ مهارتی و سطح‌بندی CEFR', 'درس تصویری با تلفظ بومی و بدون ترجمهٔ مستقیم', 'مکالمهٔ صوتی با شخصیت‌های AI و اصلاح لحظه‌ای', 'تحلیل اشتباهات رایج فارسی‌زبانان'].map((t) => (
              <div key={t} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
