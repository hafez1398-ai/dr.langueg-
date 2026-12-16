'use client';

import { useEffect, useState, useCallback } from 'react';
import { GraduationCap, Plus, Users, ClipboardList, Copy, Check, Save, CreditCard, BookOpen, Megaphone, Send, Trash2, X } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, Modal, Tabs, LevelBadge, EmptyState } from '@/components/ui';
import { toPersianDigits, formatFaDate } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface ClassRow { id: number; name: string; description: string; level: string; teacherId: number | null; teacherName: string | null; inviteCode: string; members: number; assignments: number; createdAt: string }
interface TeacherOpt { id: number; name: string; email: string }
interface PlanRow { id: string; nameFa: string; priceToman: number; durationDays: number; features: string[]; sortOrder: number }

type TabId = 'classes' | 'plans' | 'broadcast';

interface BroadcastRow { titleFa: string; bodyFa: string; recipients: number; createdAt: string }

export default function AdminClassesPage() {
  const { success, error: toastError } = useToast();
  const [tab, setTab] = useState<TabId>('classes');
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherOpt[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [distribution, setDistribution] = useState<Array<{ plan: string; count: number }>>([]);
  const [showNewClass, setShowNewClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', description: '', level: 'A1', teacherId: '' });
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [planEdits, setPlanEdits] = useState<Record<string, { priceToman: number; durationDays: number; nameFa: string; features: string[] }>>({});
  const [savingPlan, setSavingPlan] = useState<string | null>(null);
  const [broadcasts, setBroadcasts] = useState<BroadcastRow[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [bTitle, setBTitle] = useState('');
  const [bBody, setBBody] = useState('');
  const [bAudience, setBAudience] = useState<'all' | 'students' | 'teachers'>('all');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        apiGet<{ classes: ClassRow[]; teachers: TeacherOpt[] }>('/api/admin/classes'),
        apiGet<{ plans: PlanRow[]; distribution: Array<{ plan: string; count: number }> }>('/api/admin/plans'),
      ]);
      setClasses(c.classes);
      setTeachers(c.teachers);
      setPlans(p.plans);
      setDistribution(p.distribution);
      const edits: Record<string, { priceToman: number; durationDays: number; nameFa: string; features: string[] }> = {};
      p.plans.forEach((pl) => { edits[pl.id] = { priceToman: pl.priceToman, durationDays: pl.durationDays, nameFa: pl.nameFa, features: [...pl.features] }; });
      setPlanEdits(edits);
      const b = await apiGet<{ broadcasts: BroadcastRow[]; totalUsers: number }>('/api/admin/notifications');
      setBroadcasts(b.broadcasts);
      setTotalUsers(b.totalUsers);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(() => setCopied(null), 1500); } catch { /* ignore */ }
  };

  const createClass = async () => {
    if (!classForm.name.trim()) return;
    setCreating(true);
    try {
      const res = await apiPost<{ id: number; inviteCode: string }>('/api/admin/classes', {
        name: classForm.name.trim(), description: classForm.description.trim(), level: classForm.level,
        teacherId: classForm.teacherId ? Number(classForm.teacherId) : undefined,
      });
      success('کلاس ساخته شد', `کد دعوت: ${res.inviteCode}`);
      setShowNewClass(false);
      setClassForm({ name: '', description: '', level: 'A1', teacherId: '' });
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setCreating(false);
    }
  };

  const savePlan = async (id: string) => {
    const e = planEdits[id];
    if (!e) return;
    setSavingPlan(id);
    try {
      const features = e.features.map((f) => f.trim()).filter(Boolean);
      await apiPut('/api/admin/plans', { id, nameFa: e.nameFa, priceToman: e.priceToman, durationDays: e.durationDays, features });
      success('طرح به‌روز شد', 'قیمت‌گذاری در صفحهٔ تعرفه‌ها اعمال شد.');
      await load();
    } catch (err) {
      toastError('خطا', err instanceof Error ? err.message : '');
    } finally {
      setSavingPlan(null);
    }
  };

  const sendBroadcast = async () => {
    if (bTitle.trim().length < 2 || bBody.trim().length < 2) { toastError('ناقص', 'عنوان و متن اعلان الزامی است.'); return; }
    if (!confirm(`اعلان برای ${bAudience === 'all' ? 'همهٔ کاربران فعال' : bAudience === 'students' ? 'همهٔ زبان‌آموزان' : 'همهٔ معلم‌ها'} ارسال شود؟`)) return;
    setSendingBroadcast(true);
    try {
      const res = await apiPost<{ sent: number }>('/api/admin/notifications', { titleFa: bTitle.trim(), bodyFa: bBody.trim(), audience: bAudience });
      success('اعلان ارسال شد', `برای ${toPersianDigits(res.sent)} کاربر`);
      setBTitle(''); setBBody('');
      await load();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSendingBroadcast(false); }
  };

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const PLAN_FA: Record<string, string> = { free: 'رایگان', pro: 'حرفه‌ای', premium: 'ویژه' };

  return (
    <div>
      <PageHeader
        title="کلاس‌ها و طرح‌های اشتراک"
        subtitle="ساخت کلاس، تخصیص معلم، کد دعوت و مدیریت قیمت‌گذاری طرح‌ها"
        icon={<GraduationCap className="h-6 w-6" />}
        actions={tab === 'classes' ? <button onClick={() => setShowNewClass(true)} className="btn-primary"><Plus className="h-4 w-4" /> کلاس جدید</button> : null}
      />

      <div className="mb-5">
        <Tabs tabs={[{ id: 'classes' as TabId, label: 'کلاس‌ها', icon: <Users className="h-4 w-4" /> }, { id: 'plans' as TabId, label: 'طرح‌های اشتراک', icon: <CreditCard className="h-4 w-4" /> }, { id: 'broadcast' as TabId, label: 'اعلان سراسری', icon: <Megaphone className="h-4 w-4" /> }]} value={tab} onChange={setTab} />
      </div>

      {tab === 'classes' ? (
        classes.length === 0 ? (
          <EmptyState icon={<GraduationCap className="h-8 w-8" />} title="هنوز کلاسی ساخته نشده" description="اولین کلاس را بساز، معلم را مشخص کن و کد دعوت را به زبان‌آموزان بده." action={<button onClick={() => setShowNewClass(true)} className="btn-primary"><Plus className="h-4 w-4" /> کلاس جدید</button>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold">{c.name}</h3>
                    <p className="text-[11px] text-[var(--fg-muted)]">معلم: {c.teacherName || 'تخصیص نیافته'}</p>
                  </div>
                  <LevelBadge level={c.level} />
                </div>
                {c.description ? <p className="mt-2 text-xs leading-6 text-[var(--fg-muted)]">{c.description}</p> : null}
                <div className="mt-3 flex items-center gap-2 text-[11px]">
                  <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300"><Users className="h-3 w-3" /> {toPersianDigits(c.members)} زبان‌آموز</span>
                  <span className="badge bg-violet-500/10 text-violet-600 dark:text-violet-300"><ClipboardList className="h-3 w-3" /> {toPersianDigits(c.assignments)} تکلیف</span>
                </div>
                <button onClick={() => copy(c.inviteCode)} className="mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--bg-soft)] px-3 py-2 text-[11px]">
                  <span className="text-[var(--fg-muted)]">کد دعوت:</span>
                  <span className="en flex items-center gap-1 font-bold text-brand-600 dark:text-brand-300" dir="ltr">{c.inviteCode} {copied === c.inviteCode ? <Check className="h-3 w-3 text-accent-500" /> : <Copy className="h-3 w-3" />}</span>
                </button>
                <p className="mt-2 text-[10px] text-[var(--fg-subtle)]">ساخته‌شده در {formatFaDate(c.createdAt, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            ))}
          </div>
        )
      ) : tab === 'broadcast' ? (
        <div className="space-y-4">
          <div className="card space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold"><Megaphone className="h-4 w-4 text-brand-500" /> ارسال اعلان درون‌برنامه‌ای</h3>
            <p className="text-[11px] leading-6 text-[var(--fg-muted)]">اعلان برای کاربران فعال در بخش «اعلان‌ها»ی حساب آن‌ها نمایش داده می‌شود. تعداد کاربران فعال: {toPersianDigits(totalUsers)}</p>
            <div>
              <label className="label">مخاطب</label>
              <select value={bAudience} onChange={(e) => setBAudience(e.target.value as 'all' | 'students' | 'teachers')} className="input">
                <option value="all">همهٔ کاربران فعال</option>
                <option value="students">فقط زبان‌آموزان</option>
                <option value="teachers">فقط معلم‌ها</option>
              </select>
            </div>
            <div>
              <label className="label">عنوان *</label>
              <input value={bTitle} onChange={(e) => setBTitle(e.target.value)} className="input" maxLength={120} placeholder="مثلاً به‌روزرسانی برنامهٔ هفتگی" />
            </div>
            <div>
              <label className="label">متن *</label>
              <textarea value={bBody} onChange={(e) => setBBody(e.target.value)} rows={3} className="input resize-none" maxLength={600} placeholder="متن اعلان…" />
            </div>
            <button onClick={sendBroadcast} disabled={sendingBroadcast} className="btn-primary">
              {sendingBroadcast ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} ارسال اعلان
            </button>
          </div>
          <div className="card overflow-hidden">
            <p className="border-b bg-[var(--bg-soft)] px-4 py-2.5 text-xs font-bold">اعلان‌های اخیر</p>
            <div className="divide-y">
              {broadcasts.length === 0 ? <p className="p-5 text-center text-[11px] text-[var(--fg-muted)]">هنوز اعلانی ارسال نشده است.</p> : broadcasts.map((b, i) => (
                <div key={i} className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold">{b.titleFa}</p>
                    <span className="text-[10px] text-[var(--fg-subtle)]">{formatFaDate(b.createdAt, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {toPersianDigits(b.recipients)} گیرنده</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{b.bodyFa}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-3 p-4 text-xs">
            <span className="font-bold">توزیع کاربران بر اساس طرح:</span>
            {distribution.map((d) => (
              <span key={d.plan} className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">{PLAN_FA[d.plan] || d.plan}: {toPersianDigits(d.count)}</span>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((p) => {
              const e = planEdits[p.id] || { priceToman: p.priceToman, durationDays: p.durationDays, nameFa: p.nameFa, features: [...p.features] };
              return (
                <div key={p.id} className="card p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-base font-extrabold">{p.nameFa}</h3>
                    <span className="en badge bg-brand-500/10 text-[10px] text-brand-600 dark:text-brand-300">{p.id}</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="label">نام نمایشی</label>
                      <input value={e.nameFa} onChange={(ev) => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, nameFa: ev.target.value } }))} className="input" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="label">قیمت (تومان)</label>
                        <input type="number" min={0} value={e.priceToman} onChange={(ev) => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, priceToman: Number(ev.target.value) } }))} className="input" />
                      </div>
                      <div>
                        <label className="label">مدت (روز)</label>
                        <input type="number" min={0} value={e.durationDays} onChange={(ev) => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, durationDays: Number(ev.target.value) } }))} className="input" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 rounded-xl bg-[var(--bg-soft)] p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="flex items-center gap-1 text-[11px] font-bold text-[var(--fg-muted)]"><BookOpen className="h-3 w-3" /> امکانات طرح</p>
                      <button type="button" onClick={() => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, features: [...e.features, ''] } }))} className="grid h-6 w-6 place-items-center rounded-md bg-[var(--bg)] text-brand-600 dark:text-brand-300" title="افزودن امکان"><Plus className="h-3 w-3" /></button>
                    </div>
                    {e.features.map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <span className="text-[11px] text-[var(--fg-muted)]">✓</span>
                        <input value={f} onChange={(ev) => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, features: e.features.map((x, xi) => (xi === i ? ev.target.value : x)) } }))} className="input h-8 flex-1 py-1 text-[11px]" placeholder="امکان طرح" />
                        <button type="button" onClick={() => setPlanEdits((prev) => ({ ...prev, [p.id]: { ...e, features: e.features.filter((_, xi) => xi !== i) } }))} className="grid h-6 w-6 place-items-center rounded-md bg-rose-500/10 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    ))}
                    {e.features.length === 0 ? <p className="text-[11px] text-[var(--fg-subtle)]">امکانی ثبت نشده — با + اضافه کن.</p> : null}
                  </div>
                  <button onClick={() => savePlan(p.id)} disabled={savingPlan === p.id} className="btn-primary mt-4 w-full">
                    {savingPlan === p.id ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ طرح
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={showNewClass} onClose={() => setShowNewClass(false)} title="ساخت کلاس جدید" size="md">
        <div className="space-y-4">
          <div>
            <label className="label">نام کلاس *</label>
            <input value={classForm.name} onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))} className="input" placeholder="مثلاً: کلاس مکالمهٔ A2 — ترم پاییز" />
          </div>
          <div>
            <label className="label">توضیحات</label>
            <textarea value={classForm.description} onChange={(e) => setClassForm((f) => ({ ...f, description: e.target.value }))} rows={2} className="input resize-none" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">سطح کلاس</label>
              <select value={classForm.level} onChange={(e) => setClassForm((f) => ({ ...f, level: e.target.value }))} className="input">
                {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label">معلم کلاس</label>
              <select value={classForm.teacherId} onChange={(e) => setClassForm((f) => ({ ...f, teacherId: e.target.value }))} className="input">
                <option value="">تخصیص نیافته</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <p className="rounded-xl bg-brand-500/[.07] p-3 text-[11px] leading-6 text-[var(--fg-muted)]">کد دعوت کلاس به‌صورت خودکار ساخته می‌شود و زبان‌آموزان با آن از بخش «کلاس‌های من» به کلاس می‌پیوندند.</p>
          <div className="flex gap-2">
            <button onClick={() => setShowNewClass(false)} className="btn-ghost flex-1">انصراف</button>
            <button onClick={createClass} disabled={!classForm.name.trim() || creating} className="btn-primary flex-1">{creating ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />} ساخت کلاس</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
