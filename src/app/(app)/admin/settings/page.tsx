'use client';

import { useEffect, useState, useCallback } from 'react';
import { Settings, Save, Shield, Globe, SlidersHorizontal, ToggleLeft, ToggleRight, History, Info } from 'lucide-react';
import { apiGet, apiPut } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner } from '@/components/ui';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';
import { resolveSiteBrand } from '@/lib/site-brand';
import { primeSiteBrand } from '@/components/logo';

interface AuditRow { id: number; action: string; entity: string; entityId: string | null; createdAt: string; userName: string | null }
interface SettingsResponse { settings: { site?: Record<string, unknown>; limits?: Record<string, unknown>; features?: Record<string, unknown> }; audits: AuditRow[] }

interface SiteForm { titleFa: string; taglineFa: string; supportEmail: string; announcementFa: string; maintenanceMode: boolean }
interface LimitsForm { tutorDailyMessages: number; conversationDailySessions: number; maxActiveConversations: number; registrationOpen: boolean }
interface FeaturesForm { aiTutor: boolean; conversationLab: boolean; pronunciationLab: boolean; stories: boolean; classes: boolean; showPricing: boolean }

const ACTION_FA: Record<string, string> = {
  'settings.update': 'تغییر تنظیمات', 'user.update': 'ویرایش کاربر', 'content.create': 'ایجاد محتوای واژگان', 'content.update': 'ویرایش محتوا',
  'content.delete': 'حذف محتوا', 'content.toggle': 'تغییر انتشار داستان', 'content.update-course': 'ویرایش دوره', 'content.update-unit': 'ویرایش واحد',
  'content.update-lesson': 'ویرایش درس', 'content.toggle-lesson': 'تغییر انتشار درس', 'content.create-unit': 'ایجاد واحد', 'content.create-lesson': 'ایجاد درس', 'content.delete-lesson': 'حذف درس',
  'content.course.create': 'ایجاد دوره', 'content.unit.create': 'ایجاد واحد', 'content.lesson.create': 'ایجاد درس', 'content.lesson.sections': 'ویرایش بخش‌های درس',
  'content.toggle-course': 'تغییر انتشار دوره', 'content.toggle-unit': 'تغییر انتشار واحد', 'content.grammar.create': 'ایجاد گرامر', 'content.grammar.update': 'ویرایش گرامر',
  'content.story.create': 'ایجاد داستان', 'content.story.delete': 'حذف داستان', 'content.pronunciation.create': 'ایجاد تمرین تلفظ', 'content.pronunciation.delete': 'حذف تمرین تلفظ',
  'user.reset_password': 'بازنشانی رمز عبور', 'user.notify': 'ارسال اعلان به کاربر', 'user.revoke_sessions': 'باطل‌سازی نشست‌های کاربر',
  'notifications.broadcast': 'ارسال اعلان سراسری', 'plan.update': 'ویرایش طرح اشتراک',
};

export default function AdminSettingsPage() {
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [site, setSite] = useState<SiteForm>({ titleFa: 'LINGUA AI', taglineFa: '', supportEmail: '', announcementFa: '', maintenanceMode: false });
  const [limits, setLimits] = useState<LimitsForm>({ tutorDailyMessages: 50, conversationDailySessions: 10, maxActiveConversations: 5, registrationOpen: true });
  const [features, setFeatures] = useState<FeaturesForm>({ aiTutor: true, conversationLab: true, pronunciationLab: true, stories: true, classes: true, showPricing: true });
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await apiGet<SettingsResponse>('/api/admin/settings');
      setAudits(d.audits);
      const s = (d.settings.site || {}) as Record<string, unknown>;
      const brand = resolveSiteBrand(s);
      setSite({
        titleFa: brand.titleFa, taglineFa: brand.taglineFa,
        supportEmail: String(s.supportEmail ?? 'support@lingua.ai'), announcementFa: String(s.announcementFa ?? ''), maintenanceMode: Boolean(s.maintenanceMode ?? false),
      });
      const l = (d.settings.limits || {}) as Record<string, unknown>;
      setLimits({
        tutorDailyMessages: Number(l.tutorDailyMessages ?? 50), conversationDailySessions: Number(l.conversationDailySessions ?? 10),
        maxActiveConversations: Number(l.maxActiveConversations ?? 5), registrationOpen: Boolean(l.registrationOpen ?? true),
      });
      const f = (d.settings.features || {}) as Record<string, unknown>;
      setFeatures({
        aiTutor: Boolean(f.aiTutor ?? true), conversationLab: Boolean(f.conversationLab ?? true), pronunciationLab: Boolean(f.pronunciationLab ?? true),
        stories: Boolean(f.stories ?? true), classes: Boolean(f.classes ?? true), showPricing: Boolean(f.showPricing ?? true),
      });
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const save = async (key: 'site' | 'limits' | 'features', value: unknown, label: string) => {
    setSaving(key);
    try {
      await apiPut('/api/admin/settings', { key, value });
      success('تنظیمات ذخیره شد', `${label} با موفقیت به‌روز شد.`);
      if (key === 'site') primeSiteBrand(value);
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const Toggle = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
    <button type="button" onClick={() => onChange(!on)} className={cn('transition', on ? 'text-accent-500' : 'text-[var(--fg-subtle)]')} aria-pressed={on}>
      {on ? <ToggleRight className="h-8 w-8" /> : <ToggleLeft className="h-8 w-8" />}
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="تنظیمات سیستم" subtitle="پیکربندی سایت، محدودیت‌ها، قابلیت‌ها و مشاهدهٔ گزارش ممیزی (Audit Log)" icon={<Settings className="h-6 w-6" />} />

      {/* Site */}
      <section className="card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold"><Globe className="h-5 w-5 text-brand-500" /> تنظیمات سایت</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">نام پلتفرم</label>
            <input value={site.titleFa} onChange={(e) => setSite((s) => ({ ...s, titleFa: e.target.value }))} className="input" />
          </div>
          <div>
            <label className="label">ایمیل پشتیبانی</label>
            <input value={site.supportEmail} onChange={(e) => setSite((s) => ({ ...s, supportEmail: e.target.value }))} className="input en" dir="ltr" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">شعار سایت</label>
            <input value={site.taglineFa} onChange={(e) => setSite((s) => ({ ...s, taglineFa: e.target.value }))} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">اعلان سراسری (در بالای داشبورد به همه نمایش داده می‌شود — خالی = بدون اعلان)</label>
            <textarea value={site.announcementFa} onChange={(e) => setSite((s) => ({ ...s, announcementFa: e.target.value }))} rows={2} className="input resize-none" maxLength={300} />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[var(--bg-soft)] p-3.5 sm:col-span-2">
            <div>
              <p className="text-sm font-bold">حالت تعمیر و نگهداری</p>
              <p className="text-[11px] text-[var(--fg-muted)]">در صورت فعال بودن، به زبان‌آموزان پیام نگهداری نمایش داده می‌شود (مدیران دسترسی دارند).</p>
            </div>
            <Toggle on={site.maintenanceMode} onChange={(v) => setSite((s) => ({ ...s, maintenanceMode: v }))} />
          </div>
        </div>
        <button onClick={() => save('site', site, 'تنظیمات سایت')} disabled={saving === 'site'} className="btn-primary mt-4">
          {saving === 'site' ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ تنظیمات سایت
        </button>
      </section>

      {/* Limits */}
      <section className="card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold"><SlidersHorizontal className="h-5 w-5 text-amber-500" /> محدودیت‌ها و کنترل مصرف</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">پیام روزانهٔ معلم هوشمند</label>
            <input type="number" min={5} max={500} value={limits.tutorDailyMessages} onChange={(e) => setLimits((l) => ({ ...l, tutorDailyMessages: Number(e.target.value) }))} className="input" />
          </div>
          <div>
            <label className="label">جلسهٔ مکالمهٔ روزانه</label>
            <input type="number" min={2} max={100} value={limits.conversationDailySessions} onChange={(e) => setLimits((l) => ({ ...l, conversationDailySessions: Number(e.target.value) }))} className="input" />
          </div>
          <div>
            <label className="label">حداکثر مکالمهٔ فعال هم‌زمان</label>
            <input type="number" min={1} max={20} value={limits.maxActiveConversations} onChange={(e) => setLimits((l) => ({ ...l, maxActiveConversations: Number(e.target.value) }))} className="input" />
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--bg-soft)] p-3.5">
          <div>
            <p className="text-sm font-bold">ثبت‌نام کاربران جدید باز باشد</p>
            <p className="text-[11px] text-[var(--fg-muted)]">اگر خاموش باشد، صفحهٔ ثبت‌نام پیام «ثبت‌نام موقتاً بسته است» نمایش می‌دهد.</p>
          </div>
          <Toggle on={limits.registrationOpen} onChange={(v) => setLimits((l) => ({ ...l, registrationOpen: v }))} />
        </div>
        <button onClick={() => save('limits', limits, 'محدودیت‌ها')} disabled={saving === 'limits'} className="btn-primary mt-4">
          {saving === 'limits' ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ محدودیت‌ها
        </button>
      </section>

      {/* Features */}
      <section className="card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold"><Shield className="h-5 w-5 text-accent-500" /> قابلیت‌های پلتفرم</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {([
            ['aiTutor', 'معلم هوشمند', 'دسترسی به چت با معلم شخصی‌سازی‌شده'],
            ['conversationLab', 'آزمایشگاه مکالمه', 'سناریوهای نقش‌آفرینی و گزارش روانی'],
            ['pronunciationLab', 'آزمایشگاه تلفظ', 'تمرین صداهای دشوار فارسی‌زبان‌ها'],
            ['stories', 'داستان‌های تعاملی', 'داستان‌های سطح‌بندی‌شده با درک مطلب'],
            ['classes', 'کلاس‌ها و تکالیف', 'کلاس‌های معلم و تکالیف زبان‌آموزان'],
            ['showPricing', 'صفحهٔ تعرفه‌ها', 'نمایش طرح‌های اشتراک در سایت'],
          ] as Array<[keyof FeaturesForm, string, string]>).map(([key, title, desc]) => (
            <div key={key} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-soft)] p-3.5">
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="text-[11px] text-[var(--fg-muted)]">{desc}</p>
              </div>
              <Toggle on={features[key]} onChange={(v) => setFeatures((f) => ({ ...f, [key]: v }))} />
            </div>
          ))}
        </div>
        <button onClick={() => save('features', features, 'قابلیت‌ها')} disabled={saving === 'features'} className="btn-primary mt-4">
          {saving === 'features' ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ قابلیت‌ها
        </button>
      </section>

      {/* Audit log */}
      <section className="card p-5">
        <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><History className="h-5 w-5 text-violet-500" /> گزارش ممیزی (Audit Log)</h2>
        <p className="mb-3 text-xs text-[var(--fg-muted)]">۱۵ اقدام مدیریتی اخیر — هر تغییر حساس با کاربر و زمان ثبت می‌شود</p>
        {audits.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز اقدامی ثبت نشده.</p> : (
          <div className="divide-y overflow-hidden rounded-xl border">
            {audits.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-500/10 text-violet-500"><Shield className="h-3.5 w-3.5" /></span>
                  <div>
                    <p className="font-bold">{ACTION_FA[a.action] || a.action}</p>
                    <p className="text-[10px] text-[var(--fg-muted)]">{a.entity}{a.entityId ? ` · ${a.entityId}` : ''} · توسط {a.userName || 'سیستم'}</p>
                  </div>
                </div>
                <span className="text-[11px] text-[var(--fg-subtle)]">{timeAgoFa(a.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-start gap-2 rounded-2xl border border-dashed p-4 text-[11px] leading-6 text-[var(--fg-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
        متغیرهای حساس مانند کلیدهای API و AUTH_SECRET فقط از فایل .env خوانده می‌شوند و هرگز از طریق پنل مدیریت قابل مشاهده یا تغییر نیستند. تعداد اقدامات اخیر: {toPersianDigits(audits.length)}.
      </div>
    </div>
  );
}
