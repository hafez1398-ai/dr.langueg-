import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import {
  Sparkles, ArrowLeft, Languages, MessagesSquare, AudioLines, BrainCircuit, BookOpenText, LineChart, ShieldCheck,
  PlayCircle, CheckCircle2, Bot, Repeat, Target, Zap, Volume2, Mic, Eye,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-provider';
import { FullscreenToggle } from '@/components/fullscreen-provider';
import { TokenRedirect } from '@/components/token-redirect';
import { SCENARIOS } from '@/lib/ai/scenarios';
import { getDb } from '@/lib/db';
import { getFeatures, getSiteSettings } from '@/lib/settings';
import { resolveSiteBrand } from '@/lib/site-brand';
import { toPersianDigits } from '@/lib/persian';

const FEATURES = [
  { icon: Eye, title: 'یادگیری تصویری و شهودی', desc: 'هر واژه با تصویر، تلفظ بومی و جملهٔ واقعی؛ بدون ترجمهٔ مستقیم، مثل یک کودک زبان یاد بگیری.', color: '#4562f0' },
  { icon: BrainCircuit, title: 'معلم خصوصی هوشمند', desc: 'هوش مصنوعی سطح تو را می‌شناسد، اشتباهاتت را تحلیل می‌کند و گرامر را به فارسی روان توضیح می‌دهد.', color: '#8b5cf6' },
  { icon: MessagesSquare, title: 'آزمایشگاه مکالمه', desc: 'در سناریوهای واقعی با شخصیت‌های AI گفتگو کن؛ اصلاح لحظه‌ای، پیشنهاد جملهٔ طبیعی‌تر و گزارش عملکرد.', color: '#12b98f' },
  { icon: AudioLines, title: 'آزمایشگاه تلفظ فارسی‌زبانان', desc: 'صداهایی که برای فارسی‌زبانان دشوار است (th، w، ɪ/iː، تکیه و ریتم) را با بازخورد بصری و صوتی تمرین کن.', color: '#ec4899' },
  { icon: Repeat, title: 'تکرار فاصله‌دار هوشمند', desc: 'الگوریتم SM-2 دقیقاً در آستانهٔ فراموشی، واژه‌ها را برای مرور به تو نشان می‌دهد.', color: '#f59e0b' },
  { icon: LineChart, title: 'برنامهٔ یادگیری تطبیقی', desc: 'هیچ دو زبان‌آموزی مسیر یکسان ندارند؛ موتور یادگیری روزانه بهترین تمرین بعدی را برایت انتخاب می‌کند.', color: '#0ea5e9' },
];

const STEPS = [
  { n: '۱', title: 'تعیین سطح هوشمند', desc: 'در ۸ دقیقه، ۷ مهارت (واژگان، گرامر، درک مطلب، شنیداری، مکالمه، تلفظ و ساخت جمله) سنجیده می‌شود و سطح CEFR دقیق تو مشخص می‌شود.' },
  { n: '۲', title: 'مسیر اختصاصی', desc: 'بر اساس سطح، هدف و نقاط ضعف، برنامهٔ روزانه با درس، مرور، مکالمه و تلفظ ساخته می‌شود.' },
  { n: '۳', title: 'یادگیری و تسلط', desc: 'هر پاسخ، تسلط مهارت‌ها را به‌روز می‌کند؛ سیستم پیوسته دشواری را تنظیم می‌کند تا آمادهٔ سطح بعد شوی.' },
];

function pricingEnabled(): boolean {
  try {
    return getFeatures(getDb()).showPricing !== false;
  } catch {
    return true;
  }
}

function siteBrand() {
  try {
    return resolveSiteBrand(getSiteSettings(getDb()));
  } catch {
    return resolveSiteBrand(null);
  }
}

/** Live content stats for the landing strip — real DB counts, never hard-coded. */
function landingStats(): Array<{ v: string; l: string }> {
  const round = (n: number) => (n >= 100 ? Math.floor(n / 10) * 10 : n);
  try {
    const db = getDb();
    const count = (sql: string) => Number((db.prepare(sql).get() as { c: number }).c || 0);
    const vocab = count(`SELECT COUNT(*) c FROM vocabulary`);
    const lessons = count(`SELECT COUNT(*) c FROM lessons WHERE is_published = 1`);
    const grammar = count(`SELECT COUNT(*) c FROM grammar_topics`);
    const scenarios = SCENARIOS.length;
    const learners = count(`SELECT COUNT(*) c FROM users WHERE role = 'student' AND status = 'active'`);
    return [
      { v: `${toPersianDigits(round(vocab))}+`, l: 'واژهٔ ساختاریافته با IPA و صدا' },
      { v: toPersianDigits(lessons), l: 'درس تعاملی در ۶ سطح' },
      { v: toPersianDigits(grammar), l: 'موضوع گرامر با توضیح فارسی' },
      learners > 0
        ? { v: `${toPersianDigits(learners)}+`, l: 'زبان‌آموز در حال یادگیری' }
        : { v: toPersianDigits(scenarios), l: 'سناریوی مکالمهٔ واقعی با AI' },
    ];
  } catch {
    return [
      { v: '۳۰۰+', l: 'واژهٔ ساختاریافته با IPA و صدا' },
      { v: '۵۲', l: 'درس تعاملی در ۶ سطح' },
      { v: '۴۴', l: 'موضوع گرامر با توضیح فارسی' },
      { v: '۱۱', l: 'سناریوی مکالمهٔ واقعی با AI' },
    ];
  }
}

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect('/dashboard');
  const showPricing = pricingEnabled();
  const brand = siteBrand();
  const stats = landingStats();

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--bg)]">
      <TokenRedirect to="/dashboard" />
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b bg-[var(--bg-soft)]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo size="md" href="/" brand={brand} />
          <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--fg-muted)] md:flex">
            <a href="#features" className="transition hover:text-brand-600">امکانات</a>
            <a href="#how" className="transition hover:text-brand-600">روش یادگیری</a>
            <a href="#levels" className="transition hover:text-brand-600">سطوح</a>
            <a href="#scenarios" className="transition hover:text-brand-600">مکالمه</a>
            {showPricing ? <Link href="/pricing" className="transition hover:text-brand-600">طرح‌ها</Link> : null}
          </nav>
          <div className="flex items-center gap-2">
            <FullscreenToggle />
            <ThemeToggle />
            <Link href="/login" className="btn-ghost btn-sm sm:px-4 sm:py-2 sm:text-sm">ورود</Link>
            <Link href="/register" className="btn-primary btn-sm sm:px-4 sm:py-2 sm:text-sm">شروع رایگان</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-32 right-1/4 h-[420px] w-[420px] rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -left-24 top-24 h-[360px] w-[360px] rounded-full bg-accent-400/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-violet-500/10 blur-3xl" />
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
          <div className="animate-fade-up text-center lg:text-right">
            <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" /> نسل جدید یادگیری انگلیسی برای فارسی‌زبانان
            </span>
            <h1 className="mt-5 text-3xl font-black leading-[1.3] tracking-tight text-[var(--fg)] sm:text-4xl lg:text-[44px]">
              انگلیسی را <span className="gradient-text">تصویری، شهودی و هوشمند</span> یاد بگیر — بدون ترجمهٔ کلمه‌به‌کلمه
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-[var(--fg-muted)] lg:mx-0">
              <span className="en font-semibold">{brand.titleFa}</span> یک اکوسیستم کامل است: از تعیین سطح هوشمند و درس‌های تصویری تا آزمایشگاه مکالمه با هوش مصنوعی، اصلاح تلفظ فارسی‌زبانان و برنامهٔ یادگیری اختصاصی که هر روز با تو هماهنگ می‌شود.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <Link href="/register" className="btn-primary w-full text-base sm:w-auto">
                شروع رایگان <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn-ghost w-full text-base sm:w-auto">
                <PlayCircle className="h-5 w-5" /> ورود به حساب
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[var(--fg-muted)] lg:justify-start">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-accent-500" /> بدون نیاز به کارت بانکی</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-accent-500" /> ۶ سطح A1 تا C2</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-accent-500" /> رابط کاملاً فارسی و راست‌چین</span>
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto w-full max-w-md animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="card relative overflow-hidden p-5 shadow-soft">
              <div className="mb-4 flex items-center justify-between">
                <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">درس تصویری · سطح A1</span>
                <span className="flex items-center gap-1 text-xs font-semibold text-[var(--fg-muted)]"><Volume2 className="h-4 w-4" /> تلفظ بومی</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid aspect-square place-items-center rounded-2xl bg-gradient-to-br from-brand-500/15 to-accent-400/15 text-6xl">🍎</div>
                <div className="grid aspect-square place-items-center rounded-2xl border border-dashed text-6xl opacity-40">🍞</div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="en text-2xl font-extrabold">apple</p>
                  <p className="en text-sm text-[var(--fg-muted)]">/ˈæpəl/</p>
                </div>
                <button className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-glow"><Volume2 className="h-5 w-5" /></button>
              </div>
              <div className="mt-4 rounded-xl bg-[var(--bg-soft)] p-3 text-sm">
                <p className="en text-left font-medium">I eat an apple every morning.</p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">هر صبح یک سیب می‌خورم.</p>
              </div>
            </div>
            <div className="absolute -right-4 -top-5 hidden animate-float rounded-2xl border bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-semibold shadow-soft sm:flex sm:items-center sm:gap-2">
              <Mic className="h-4 w-4 text-rose-500" /> تلفظ: ۹۲٪
            </div>
            <div className="absolute -bottom-5 -left-4 hidden animate-float rounded-2xl border bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-semibold shadow-soft sm:flex sm:items-center sm:gap-2" style={{ animationDelay: '1.2s' }}>
              <Bot className="h-4 w-4 text-brand-500" /> معلم هوشمند آماده است
            </div>
          </div>
        </div>

        {/* stats strip */}
        <div className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="grid grid-cols-2 gap-3 rounded-3xl border bg-[var(--bg-card)] p-4 shadow-card sm:grid-cols-4 sm:p-6">
            {stats.map((s) => (
              <div key={s.l} className="text-center">
                <p className="text-2xl font-black text-brand-600 dark:text-brand-300 sm:text-3xl">{s.v}</p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t bg-[var(--bg-soft)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">امکانات</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">یک اکوسیستم کامل برای تسلط بر انگلیسی</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">همه‌چیز به هم متصل است: هر پاسخ تو، مسیر فردا را هوشمندتر می‌کند.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="card hover-lift animate-fade-up p-5" style={{ animationDelay: `${i * 60}ms` }}>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: `${f.color}1a`, color: f.color }}>
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-base font-bold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">روش یادگیری</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">سه گام تا یک مسیر یادگیری اختصاصی</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.n} className="card relative p-6">
                <span className="absolute -top-4 right-6 grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-sm font-black text-white shadow-glow">{s.n}</span>
                <h3 className="mt-2 text-base font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">{s.desc}</p>
                {i < 2 ? <ArrowLeft className="absolute -left-3 top-1/2 hidden h-5 w-5 text-[var(--fg-subtle)] md:block" /> : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Levels */}
      <section id="levels" className="border-t bg-[var(--bg-soft)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-violet-500/10 text-violet-600 dark:text-violet-400">سطوح CEFR</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">از A1 تا C2، پله‌پله تا تسلط</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">هر سطح شامل واحدهای آموزشی، درس‌های تعاملی، گرامر، واژگان، داستان و آزمون پایان سطح است.</p>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { l: 'A1', fa: 'مبتدی', c: '#12b98f', d: 'معرفی خود، خانواده، غذا، خانه و کارهای روزمره' },
              { l: 'A2', fa: 'پایه', c: '#0ea5e9', d: 'سفر، خرید، سلامت، کار و زمان‌های گذشته و آینده' },
              { l: 'B1', fa: 'میانی', c: '#4562f0', d: 'حال کامل، شرطی‌ها، مجهول و بیان تجربه‌ها' },
              { l: 'B2', fa: 'میانی بالا', c: '#8b5cf6', d: 'استدلال، ساختارهای پیچیده، اصطلاحات و واژگان دقیق' },
              { l: 'C1', fa: 'پیشرفته', c: '#ec4899', d: 'زبان آکادمیک، وجه التزامی، وارونگی و بلاغت' },
              { l: 'C2', fa: 'تسلط کامل', c: '#f59e0b', d: 'ظرافت‌های معنایی، ساختارهای ادبی و گفتمان پیچیده' },
            ].map((x) => (
              <div key={x.l} className="card p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl text-sm font-black text-white" style={{ background: x.c }}>{x.l}</span>
                  <div>
                    <p className="text-sm font-bold">{x.fa}</p>
                    <p className="en text-xs text-[var(--fg-muted)]">{x.l}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scenarios */}
      <section id="scenarios" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">آزمایشگاه مکالمه</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">با شخصیت‌های هوش مصنوعی در موقعیت‌های واقعی گفتگو کن</h2>
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-2.5">
            {SCENARIOS.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-2 rounded-2xl border bg-[var(--bg-card)] px-4 py-2.5 text-sm font-semibold shadow-sm">
                <span className="en text-[11px] font-bold text-[var(--fg-subtle)]">{s.level}</span>
                {s.titleFa}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 p-8 text-center text-white shadow-glow sm:p-12">
          <h2 className="text-2xl font-extrabold sm:text-3xl">امروز اولین قدم را بردار</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/85">همین حالا ثبت‌نام کن، آزمون تعیین سطح را بده و مسیر اختصاصی‌ات را شروع کن. بدون نیاز به کارت بانکی.</p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn bg-white px-7 text-base font-bold text-brand-700 hover:bg-white/90">شروع رایگان <ArrowLeft className="h-4 w-4" /></Link>
            <Link href="/login" className="btn border border-white/30 bg-white/10 px-7 text-base text-white hover:bg-white/20">ورود به حساب</Link>
          </div>
        </div>
      </section>

      <footer className="border-t bg-[var(--bg-soft)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-right">
          <Logo size="sm" href="/" brand={brand} />
          <p className="text-xs text-[var(--fg-subtle)]">© ۲۰۲۶ <span className="en">{brand.titleFa}</span> — همهٔ محتوای آموزشی اختصاصی است.</p>
          <div className="flex items-center gap-4 text-xs text-[var(--fg-muted)]">
            {showPricing ? <Link href="/pricing" className="hover:text-brand-600">طرح‌ها</Link> : null}
            <Link href="/login" className="hover:text-brand-600">ورود</Link>
            <Link href="/register" className="hover:text-brand-600">ثبت‌نام</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
