'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Bot, Zap, AlertTriangle, CheckCircle2, XCircle, Play, Save, Clock, Cpu, ShieldCheck, Activity, SlidersHorizontal,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, StatCard, ProgressBar } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface AiData {
  config: { provider: string; configured: boolean; model: string; baseConfigured: string };
  limits: { tutorDailyMessages?: number; conversationDailySessions?: number };
  totals: { calls: number; tokensIn: number; tokensOut: number; avgLatencyMs: number; failures: number };
  byPurpose: Array<{ purpose: string; provider: string; calls: number; tokensIn: number; tokensOut: number; avgLatencyMs: number; failures: number }>;
  recent: Array<{ id: number; provider: string; model: string; purpose: string; tokensIn: number; tokensOut: number; latencyMs: number; success: boolean; createdAt: string; userName: string | null }>;
  daily: Array<{ day: string; calls: number; tokens: number }>;
  errorRules: Array<{ code?: string; titleFa?: string; [key: string]: unknown }>;
  engine: { localEngine: string; errorRules: number };
}

const PURPOSE_FA: Record<string, string> = {
  tutor: 'معلم هوشمند', conversation: 'مکالمه', 'conversation-reply': 'پاسخ مکالمه', 'admin-test': 'آزمایش اتصال', placement: 'تعیین سطح',
};

export default function AdminAiPage() {
  const { success, error: toastError } = useToast();
  const [data, setData] = useState<AiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ provider: string; model: string; success: boolean; latencyMs: number; error: string | null; content: string | null } | null>(null);
  const [tutorLimit, setTutorLimit] = useState(50);
  const [convLimit, setConvLimit] = useState(10);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await apiGet<AiData>('/api/admin/ai');
      setData(d);
      setTutorLimit(Number(d.limits.tutorDailyMessages ?? 50));
      setConvLimit(Number(d.limits.conversationDailySessions ?? 10));
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiPost<{ provider: string; model: string; success: boolean; latencyMs: number; error: string | null; content: string | null }>('/api/admin/ai', { action: 'test' });
      setTestResult(res);
      if (res.success) success('اتصال موفق بود', `ارائه‌دهنده: ${res.provider} · مدل: ${res.model} · ${toPersianDigits(res.latencyMs)} میلی‌ثانیه`);
      else toastError('اتصال ناموفق بود', res.error || 'ارائه‌دهنده پاسخ نداد.');
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setTesting(false);
      load();
    }
  };

  const saveLimits = async () => {
    setSaving(true);
    try {
      await apiPost('/api/admin/ai', { action: 'update-limits', tutorDailyMessages: tutorLimit, conversationDailySessions: convLimit });
      success('محدودیت‌ها ذخیره شد', 'سهمیه‌های روزانهٔ جدید از همین حالا اعمال می‌شوند.');
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  if (!data) return <div className="card p-8 text-center text-sm text-[var(--fg-muted)]">اطلاعات در دسترس نیست.</div>;

  const successRate = data.totals.calls ? Math.round(((data.totals.calls - data.totals.failures) / data.totals.calls) * 100) : 100;
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.calls));

  return (
    <div className="space-y-6">
      <PageHeader
        title="عملکرد هوش مصنوعی"
        subtitle="وضعیت ارائه‌دهندهٔ AI، مصرف، خطاها، قوانین تشخیص خطای فارسی‌زبان‌ها و سهمیه‌های کاربران"
        icon={<Bot className="h-6 w-6" />}
        actions={<button onClick={testConnection} disabled={testing} className="btn-primary">{testing ? <Spinner className="h-4 w-4" /> : <Play className="h-4 w-4" />} آزمایش اتصال ارائه‌دهنده</button>}
      />

      {/* Provider status */}
      <div className={cn('card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between', data.config.configured ? 'border-accent-500/40' : '')}>
        <div className="flex items-center gap-4">
          <span className={cn('grid h-14 w-14 place-items-center rounded-2xl text-white shadow', data.config.configured ? 'bg-accent-500' : 'bg-brand-600')}>
            <Cpu className="h-7 w-7" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold">{data.config.configured ? 'مدل زبانی متصل است' : 'موتور آموزشی محلی LINGUA'}</h2>
              <span className={cn('badge text-[10px]', data.config.configured ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400' : 'bg-brand-500/10 text-brand-600 dark:text-brand-300')}>{data.config.provider}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              مدل: <span className="en" dir="ltr">{data.config.model}</span> · درگاه: <span className="en" dir="ltr">{data.config.baseConfigured || '—'}</span>
            </p>
            <p className="mt-1 max-w-xl text-[11px] leading-5 text-[var(--fg-muted)]">
              {data.config.configured
                ? 'درخواست‌های مکالمه و معلم هوشمند به این مدل ارسال می‌شوند و در صورت خطا، به‌صورت خودکار موتور محلی پاسخ می‌دهد تا تجربهٔ کاربر قطع نشود.'
                : 'بدون کلید API، موتور قوانین محلی همهٔ قابلیت‌ها را ارائه می‌دهد: نقش‌آفرینی گام‌به‌گام مکالمه، تصحیح خطاهای فارسی‌زبان‌ها و پاسخ‌های آموزشی. برای اتصال مدل زبانی، AI_PROVIDER و کلید را در فایل .env تنظیم کن.'}
            </p>
          </div>
        </div>
      </div>

      {testResult ? (
        <div className={cn('rounded-2xl border p-4 text-sm', testResult.success ? 'border-accent-500/30 bg-accent-500/[.06]' : 'border-rose-500/30 bg-rose-500/[.06]')}>
          <div className="flex items-center gap-2 font-bold">
            {testResult.success ? <CheckCircle2 className="h-5 w-5 text-accent-500" /> : <XCircle className="h-5 w-5 text-rose-500" />}
            {testResult.success ? 'آزمایش اتصال موفق بود' : 'آزمایش اتصال ناموفق بود'}
          </div>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">ارائه‌دهنده: {testResult.provider} · مدل: {testResult.model} · زمان پاسخ: {toPersianDigits(testResult.latencyMs)} میلی‌ثانیه</p>
          {testResult.content ? <p className="en mt-1 text-xs" dir="ltr">پاسخ آزمایشی: “{testResult.content}”</p> : null}
          {testResult.error ? <p className="mt-1 text-xs text-rose-500">{testResult.error}</p> : null}
        </div>
      ) : null}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Activity className="h-5 w-5" />} label="کل فراخوانی‌ها" value={toPersianDigits(data.totals.calls)} hint={`${toPersianDigits(data.totals.tokensIn + data.totals.tokensOut)} توکن مصرف‌شده`} color="#4562f0" />
        <StatCard icon={<ShieldCheck className="h-5 w-5" />} label="نرخ موفقیت" value={`${toPersianDigits(successRate)}٪`} hint={`${toPersianDigits(data.totals.failures)} خطا`} color={successRate >= 95 ? '#12b98f' : '#f59e0b'} delay={50} />
        <StatCard icon={<Clock className="h-5 w-5" />} label="میانگین زمان پاسخ" value={`${toPersianDigits(Math.round(data.totals.avgLatencyMs))} ms`} hint="از ثبت درخواست تا پاسخ" color="#8b5cf6" delay={100} />
        <StatCard icon={<Zap className="h-5 w-5" />} label="قوانین تشخیص خطا" value={toPersianDigits(data.engine.errorRules)} hint="موتور خطای فارسی‌زبان‌ها" color="#f59e0b" delay={150} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily calls */}
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-1 text-base font-bold">فراخوانی‌های ۱۴ روز اخیر</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">تعداد درخواست‌های AI در هر روز (شامل آزمون‌های اتصال مدیر)</p>
          {data.daily.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--fg-muted)]">هنوز فراخوانی AI ثبت نشده — یک مکالمه یا گفتگو با معلم هوشمند شروع کن.</p>
          ) : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={data.daily} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,130,170,.18)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 9, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} minTickGap={10} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} width={26} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
                  <Bar dataKey="calls" name="فراخوانی" fill="#4562f0" radius={[6, 6, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Limits */}
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><SlidersHorizontal className="h-4 w-4 text-brand-500" /> سهمیه‌های روزانهٔ کاربران</h2>
          <p className="mb-4 text-xs text-[var(--fg-muted)]">برای کنترل هزینهٔ مدل زبانی و جلوگیری از سوءاستفاده</p>
          <div className="space-y-4">
            <div>
              <label className="label">حداکثر پیام روزانه با معلم هوشمند (زبان‌آموز)</label>
              <input type="number" min={5} max={500} value={tutorLimit} onChange={(e) => setTutorLimit(Number(e.target.value))} className="input" />
            </div>
            <div>
              <label className="label">حداکثر جلسهٔ مکالمهٔ روزانه</label>
              <input type="number" min={2} max={100} value={convLimit} onChange={(e) => setConvLimit(Number(e.target.value))} className="input" />
            </div>
            <button onClick={saveLimits} disabled={saving} className="btn-primary w-full">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ سهمیه‌ها</button>
            <p className="text-[11px] leading-5 text-[var(--fg-subtle)]">تغییرات در جدول settings (کلید limits) ذخیره می‌شود و بلافاصله اعمال می‌گردد.</p>
          </div>
        </section>
      </div>

      {/* By purpose + recent */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-base font-bold">مصرف به تفکیک هدف</h2>
          {data.byPurpose.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">داده‌ای موجود نیست.</p> : (
            <div className="space-y-3">
              {data.byPurpose.map((p, i) => (
                <div key={`${p.purpose}-${p.provider}-${i}`} className="rounded-xl bg-[var(--bg-soft)] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold">{PURPOSE_FA[p.purpose] || p.purpose} <span className="badge bg-[var(--bg-card)] text-[10px] font-normal text-[var(--fg-muted)] ring-1 ring-[var(--border)]">{p.provider}</span></span>
                    <span className="text-[var(--fg-muted)]">{toPersianDigits(p.calls)} فراخوانی · {toPersianDigits(p.avgLatencyMs)}ms</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-[var(--fg-muted)]">
                    <span>ورودی: {toPersianDigits(p.tokensIn)} توکن</span>
                    <span>· خروجی: {toPersianDigits(p.tokensOut)} توکن</span>
                    {p.failures > 0 ? <span className="font-bold text-rose-500">· {toPersianDigits(p.failures)} خطا</span> : null}
                  </div>
                  <ProgressBar value={data.totals.calls ? (p.calls / Math.max(1, Math.max(...data.byPurpose.map((x) => x.calls)))) * 100 : 0} className="mt-2 h-1" />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-base font-bold">آخرین فراخوانی‌ها</h2>
          {data.recent.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز فراخوانی ثبت نشده.</p> : (
            <div className="max-h-[360px] space-y-1.5 overflow-y-auto">
              {data.recent.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-soft)] px-3 py-2 text-[11px]">
                  <div className="flex min-w-0 items-center gap-2">
                    {r.success ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent-500" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" />}
                    <span className="truncate font-bold">{PURPOSE_FA[r.purpose] || r.purpose}</span>
                    <span className="text-[var(--fg-muted)]">{r.userName || '—'}</span>
                  </div>
                  <span className="shrink-0 text-[var(--fg-muted)]">{toPersianDigits(r.latencyMs)}ms · {new Date(r.createdAt).toLocaleDateString('fa-IR')}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Error rules */}
      <section className="card p-5">
        <h2 className="mb-1 text-base font-bold">موتور تشخیص خطاهای فارسی‌زبان‌ها</h2>
        <p className="mb-3 text-xs text-[var(--fg-muted)]">این قوانین در مکالمه، معلم هوشمند و آزمون تعیین سطح استفاده می‌شوند و خطاهای رایجی مثل حذف «is»، «I am agree» و ... را با توضیح فارسی تشخیص می‌دهند.</p>
        <div className="flex flex-wrap gap-1.5">
          {data.errorRules.map((r, i) => (
            <span key={(r.code as string) || i} className="badge bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300">{(r.titleFa as string) || (r.code as string) || `قانون ${i + 1}`}</span>
          ))}
        </div>
      </section>
    </div>
  );
}
