'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Users, Search, Shield, UserCheck, Ban, CheckCircle2, ChevronRight, ChevronLeft, Save, Filter, KeyRound, Bell, LogOut, BarChart3, BookOpen, Languages, Mic2, RefreshCw, Send } from 'lucide-react';
import { apiGet, apiPatch, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, Avatar, Modal, EmptyState, LevelBadge, ProgressBar, Tabs } from '@/components/ui';
import { toPersianDigits, formatFaDate, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface AdminUser {
  id: number; name: string; email: string; role: string; level: string; plan: string; status: string; xp: number; streak: number;
  avatarColor: string; createdAt: string; completedLessons: number; vocabCount: number; dailyGoalMinutes?: number;
}
interface UsersResponse { users: AdminUser[]; total: number; page: number; pages: number; pageSize: number }

interface UserDetail {
  user: { id: number; name: string; email: string; role: string; status: string; level: string; placementLevel: string; plan: string; planExpiresAt: string | null; xp: number; streak: number; longestStreak: number; dailyGoalMinutes: number; avatarColor: string; createdAt: string; lastActiveDate: string | null };
  profile: { nativeLanguage: string | null; learningGoal: string | null; interests: string | null; occupation: string | null; weeklyHours: number | null; onboardingCompleted: boolean } | null;
  skills: Array<{ skill: string; score: number; level: string; lastEvidenceAt: string | null }>;
  stats: { lessons: { total: number; completed: number; avgScore: number }; vocab: { total: number; mastered: number; review: number; learning: number }; stories: { total: number; completed: number; bestScore: number } };
  lessons: Array<{ lessonId: string; titleFa: string | null; status: string; progress: number; score: number; attempts: number; timeSpentSec: number; completedAt: string | null }>;
  attempts: Array<{ id: number; lessonId: string; titleFa: string | null; status: string; score: number; correctCount: number; totalGraded: number; startedAt: string; completedAt: string | null }>;
  grammar: Array<{ titleFa: string; slug: string; mastery: number; attempts: number; correct: number; status: string }>;
  classes: Array<{ id: string; name: string; level: string; inviteCode: string }>;
  activity: Array<{ kind: string; labelFa: string; xp: number; minutes: number; score: number | null; day: string; createdAt: string }>;
  notifications: Array<{ id: number; titleFa: string; bodyFa: string; kind: string; isRead: boolean; createdAt: string }>;
}

const ROLE_FA: Record<string, string> = { student: 'زبان‌آموز', teacher: 'معلم', admin: 'مدیر' };
const PLAN_FA: Record<string, string> = { free: 'رایگان', pro: 'حرفه‌ای', premium: 'ویژه' };
const ROLE_COLOR: Record<string, string> = { student: 'bg-brand-500/10 text-brand-600 dark:text-brand-300', teacher: 'bg-violet-500/10 text-violet-600 dark:text-violet-300', admin: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' };
const SKILL_FA: Record<string, string> = { vocab: 'واژگان', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', reading: 'خواندن', pronunciation: 'تلفظ' };

type DetailTab = 'overview' | 'progress' | 'attempts' | 'account';

export default function AdminUsersPage() {
  const { success, error: toastError } = useToast();
  const [data, setData] = useState<UsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [form, setForm] = useState({ name: '', role: 'student', status: 'active', plan: 'free', level: 'A1', dailyGoalMinutes: 15 });
  const [saving, setSaving] = useState(false);
  const [detailFor, setDetailFor] = useState<AdminUser | null>(null);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [newPassword, setNewPassword] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (opts: { q?: string; role?: string; status?: string; page?: number } = {}) => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      const qq = opts.q ?? q; const rr = opts.role ?? role; const ss = opts.status ?? status; const pg = opts.page ?? page;
      if (qq.trim()) p.set('q', qq.trim());
      if (rr) p.set('role', rr);
      if (ss) p.set('status', ss);
      p.set('page', String(pg));
      const d = await apiGet<UsersResponse>(`/api/admin/users?${p.toString()}`);
      setData(d);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [q, role, status, page, toastError]);

  useEffect(() => { load({ page: 1 }); setPage(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [role, status]);

  const onSearch = (v: string) => {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setPage(1); load({ page: 1, q: v }); }, 350);
  };

  const openEdit = (u: AdminUser) => {
    setEditing(u);
    setForm({ name: u.name, role: u.role, status: u.status, plan: u.plan, level: u.level, dailyGoalMinutes: u.dailyGoalMinutes ?? 15 });
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      // Only send the daily goal when the admin actually changed it, so editing
      // a user's role doesn't silently reset their daily goal (was hardcoded 15).
      const payload: Record<string, unknown> = { name: form.name, role: form.role, status: form.status, plan: form.plan, level: form.level };
      if (form.dailyGoalMinutes !== (editing.dailyGoalMinutes ?? 15)) payload.dailyGoalMinutes = form.dailyGoalMinutes;
      await apiPatch(`/api/admin/users/${editing.id}`, payload);
      success('کاربر به‌روز شد', `تغییرات «${editing.name}» ذخیره شد.`);
      setEditing(null);
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (u: AdminUser) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await apiPatch(`/api/admin/users/${u.id}`, { status: nextStatus });
      success(nextStatus === 'suspended' ? 'کاربر معلق شد' : 'کاربر فعال شد', u.name);
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    }
  };

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const d = await apiGet<UserDetail>(`/api/admin/users/${id}`);
      setDetail(d);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setDetailLoading(false);
    }
  }, [toastError]);

  const openDetail = (u: AdminUser, tab: DetailTab = 'overview') => {
    setDetailFor(u); setDetail(null); setDetailTab(tab); setNewPassword(''); setNotifTitle(''); setNotifBody('');
    loadDetail(u.id);
  };

  const resetPassword = async () => {
    if (!detailFor) return;
    if (newPassword.length < 8) { toastError('ناقص', 'رمز عبور باید حداقل ۸ کاراکتر باشد.'); return; }
    setActionBusy('pw');
    try {
      await apiPost(`/api/admin/users/${detailFor.id}`, { action: 'reset-password', newPassword });
      success('رمز عبور تغییر کرد', 'همهٔ نشست‌های فعال کاربر باطل شد.');
      setNewPassword('');
      loadDetail(detailFor.id);
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setActionBusy(null); }
  };

  const sendNotify = async () => {
    if (!detailFor) return;
    if (notifTitle.trim().length < 2 || notifBody.trim().length < 2) { toastError('ناقص', 'عنوان و متن اعلان الزامی است.'); return; }
    setActionBusy('notify');
    try {
      await apiPost(`/api/admin/users/${detailFor.id}`, { action: 'notify', titleFa: notifTitle.trim(), bodyFa: notifBody.trim() });
      success('اعلان ارسال شد', `برای «${detailFor.name}»`);
      setNotifTitle(''); setNotifBody('');
      loadDetail(detailFor.id);
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setActionBusy(null); }
  };

  const revokeSessions = async () => {
    if (!detailFor) return;
    if (!confirm(`همهٔ نشست‌های «${detailFor.name}» باطل شوند؟ کاربر باید دوباره وارد شود.`)) return;
    setActionBusy('revoke');
    try {
      await apiPost(`/api/admin/users/${detailFor.id}`, { action: 'revoke-sessions' });
      success('نشست‌ها باطل شد', detailFor.name);
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setActionBusy(null); }
  };

  return (
    <div>
      <PageHeader title="مدیریت کاربران" subtitle="جستجو، تغییر نقش، اشتراک، سطح، وضعیت دسترسی و مشاهدهٔ پیشرفت کاربران" icon={<Users className="h-6 w-6" />} />

      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input value={q} onChange={(e) => onSearch(e.target.value)} className="input pr-10" placeholder="جستجوی نام یا ایمیل…" />
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--fg-muted)]"><Filter className="h-3.5 w-3.5" /> نقش:</span>
          {['', 'student', 'teacher', 'admin'].map((r) => (
            <button key={r || 'all'} onClick={() => setRole(r)} className={cn('rounded-full px-3 py-1 text-xs font-bold transition', role === r ? 'bg-brand-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}>
              {r ? ROLE_FA[r] : 'همه'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {['', 'active', 'suspended'].map((s) => (
            <button key={s || 'all'} onClick={() => setStatus(s)} className={cn('rounded-full px-3 py-1 text-xs font-bold transition', status === s ? 'bg-accent-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-accent-500/10')}>
              {s === 'active' ? 'فعال' : s === 'suspended' ? 'معلق' : 'همه وضعیت‌ها'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}</div>
      ) : !data || data.users.length === 0 ? (
        <EmptyState icon={<Users className="h-8 w-8" />} title="کاربری پیدا نشد" description="فیلترها یا عبارت جستجو را تغییر بده." />
      ) : (
        <>
          <div className="mb-2 text-xs text-[var(--fg-muted)]">{toPersianDigits(data.total)} کاربر پیدا شد</div>
          <div className="space-y-2">
            {data.users.map((u) => (
              <div key={u.id} className={cn('card flex flex-col gap-3 p-4 sm:flex-row sm:items-center', u.status === 'suspended' && 'opacity-75')}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={u.name} color={u.avatarColor} size={42} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button onClick={() => openDetail(u)} className="truncate text-sm font-bold hover:text-brand-600 hover:underline">{u.name}</button>
                      <span className={cn('badge text-[10px]', ROLE_COLOR[u.role])}>{ROLE_FA[u.role] || u.role}</span>
                      {u.status === 'suspended' ? <span className="badge bg-rose-500/10 text-[10px] text-rose-500">معلق</span> : null}
                    </div>
                    <p className="en truncate text-[11px] text-[var(--fg-muted)]" dir="ltr">{u.email}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[var(--fg-muted)]">
                      <span>سطح <b>{u.level}</b></span>
                      <span>· {PLAN_FA[u.plan] || u.plan}</span>
                      <span>· {toPersianDigits(u.xp)} XP</span>
                      <span>· 🔥 {toPersianDigits(u.streak)} روز</span>
                      <span>· {toPersianDigits(u.completedLessons)} درس</span>
                      <span>· {toPersianDigits(u.vocabCount)} واژه</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  <button onClick={() => openDetail(u, 'progress')} className="btn-soft btn-sm"><BarChart3 className="h-3.5 w-3.5" /> پیشرفت</button>
                  <button onClick={() => openEdit(u)} className="btn-soft btn-sm"><Shield className="h-3.5 w-3.5" /> مدیریت</button>
                  {u.role !== 'admin' ? (
                    <button onClick={() => quickToggle(u)} className={cn('btn btn-sm', u.status === 'active' ? 'btn-danger' : 'btn-accent')}>
                      {u.status === 'active' ? <><Ban className="h-3.5 w-3.5" /> تعلیق</> : <><CheckCircle2 className="h-3.5 w-3.5" /> فعال‌سازی</>}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {data.pages > 1 ? (
            <div className="mt-5 flex items-center justify-center gap-2">
              <button onClick={() => { const p = Math.max(1, page - 1); setPage(p); load({ page: p }); }} disabled={page <= 1} className="btn-ghost btn-sm"><ChevronRight className="h-4 w-4" /> قبلی</button>
              <span className="px-3 text-xs font-bold text-[var(--fg-muted)]">صفحهٔ {toPersianDigits(page)} از {toPersianDigits(data.pages)}</span>
              <button onClick={() => { const p = Math.min(data.pages, page + 1); setPage(p); load({ page: p }); }} disabled={page >= data.pages} className="btn-ghost btn-sm">بعدی <ChevronLeft className="h-4 w-4" /></button>
            </div>
          ) : null}
        </>
      )}

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `مدیریت «${editing.name}»` : ''} size="md">
        {editing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-[var(--bg-soft)] p-3">
              <Avatar name={editing.name} color={editing.avatarColor} size={40} />
              <div>
                <p className="text-sm font-bold">{editing.name}</p>
                <p className="en text-[11px] text-[var(--fg-muted)]" dir="ltr">{editing.email}</p>
                <p className="text-[10px] text-[var(--fg-subtle)]">عضویت: {formatFaDate(editing.createdAt, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">نام نمایشی</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" maxLength={60} placeholder="نام کاربر" />
              </div>
              <div>
                <label className="label">نقش</label>
                <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="input">
                  <option value="student">زبان‌آموز</option>
                  <option value="teacher">معلم</option>
                  <option value="admin">مدیر</option>
                </select>
              </div>
              <div>
                <label className="label">وضعیت</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="input">
                  <option value="active">فعال</option>
                  <option value="suspended">معلق</option>
                </select>
              </div>
              <div>
                <label className="label">طرح اشتراک</label>
                <select value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))} className="input">
                  <option value="free">رایگان</option>
                  <option value="pro">حرفه‌ای</option>
                  <option value="premium">ویژه</option>
                </select>
              </div>
              <div>
                <label className="label">سطح CEFR</label>
                <select value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))} className="input">
                  {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label">هدف روزانهٔ یادگیری (دقیقه)</label>
                <select value={form.dailyGoalMinutes} onChange={(e) => setForm((f) => ({ ...f, dailyGoalMinutes: Number(e.target.value) }))} className="input">
                  {[5, 10, 15, 20, 30, 45, 60].map((g) => <option key={g} value={g}>{toPersianDigits(g)} دقیقه</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setEditing(null)} className="btn-ghost flex-1">انصراف</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detailFor} onClose={() => { setDetailFor(null); setDetail(null); }} title={detailFor ? `پروندهٔ «${detailFor.name}»` : ''} size="xl">
        {detailFor ? (
          detailLoading || !detail ? (
            <div className="grid place-items-center py-16"><Spinner className="h-7 w-7 text-brand-500" /></div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--bg-soft)] p-3">
                <Avatar name={detail.user.name} color={detail.user.avatarColor} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold">{detail.user.name}</p>
                    <span className={cn('badge text-[10px]', ROLE_COLOR[detail.user.role])}>{ROLE_FA[detail.user.role]}</span>
                    <LevelBadge level={detail.user.level} />
                    <span className="badge bg-[var(--bg)] text-[10px] text-[var(--fg-muted)]">{PLAN_FA[detail.user.plan] || detail.user.plan}</span>
                  </div>
                  <p className="en text-[11px] text-[var(--fg-muted)]" dir="ltr">{detail.user.email}</p>
                  <p className="text-[10px] text-[var(--fg-subtle)]">
                    عضویت {formatFaDate(detail.user.createdAt, { year: 'numeric', month: 'long', day: 'numeric' })} · آخرین فعالیت {detail.user.lastActiveDate || '—'}
                    {detail.user.planExpiresAt ? ` · انقضای طرح ${formatFaDate(detail.user.planExpiresAt, { year: 'numeric', month: 'short', day: 'numeric' })}` : ''}
                  </p>
                </div>
                <button onClick={() => loadDetail(detailFor.id)} className="btn-ghost btn-sm"><RefreshCw className="h-3.5 w-3.5" /> تازه‌سازی</button>
              </div>

              <Tabs<TabDetail>
                tabs={[
                  { id: 'overview', label: 'نمای کلی', icon: <BarChart3 className="h-4 w-4" /> },
                  { id: 'progress', label: 'پیشرفت و مهارت‌ها', icon: <BookOpen className="h-4 w-4" /> },
                  { id: 'attempts', label: 'تلاش‌ها و فعالیت', icon: <Mic2 className="h-4 w-4" /> },
                  { id: 'account', label: 'حساب و اعلان', icon: <KeyRound className="h-4 w-4" /> },
                ]}
                value={detailTab}
                onChange={setDetailTab}
              />

              {detailTab === 'overview' ? (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-4">
                    <MiniStat label="XP کل" value={toPersianDigits(detail.user.xp)} hint={`استریک ${toPersianDigits(detail.user.streak)} روزه`} />
                    <MiniStat label="درس‌ها" value={`${toPersianDigits(detail.stats.lessons.completed)}/${toPersianDigits(detail.stats.lessons.total)}`} hint={`میانگین نمره ${toPersianDigits(detail.stats.lessons.avgScore)}٪`} />
                    <MiniStat label="واژگان" value={toPersianDigits(detail.stats.vocab.total)} hint={`${toPersianDigits(detail.stats.vocab.mastered)} تسلط یافته`} />
                    <MiniStat label="داستان‌ها" value={`${toPersianDigits(detail.stats.stories.completed)}/${toPersianDigits(detail.stats.stories.total)}`} hint={`بهترین نمره ${toPersianDigits(detail.stats.stories.bestScore)}٪`} />
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="card p-3">
                      <p className="mb-2 text-xs font-bold">سطح مهارت‌ها</p>
                      <div className="space-y-2">
                        {detail.skills.length === 0 ? <p className="text-[11px] text-[var(--fg-muted)]">داده‌ای ثبت نشده.</p> : detail.skills.map((s) => (
                          <div key={s.skill}>
                            <div className="mb-0.5 flex items-center justify-between text-[11px]">
                              <span className="font-bold">{SKILL_FA[s.skill] || s.skill}</span>
                              <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(s.score))}٪ · {s.level}</span>
                            </div>
                            <ProgressBar value={s.score} />
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="card p-3">
                      <p className="mb-2 text-xs font-bold">اطلاعات یادگیری</p>
                      <div className="space-y-1.5 text-[11px] text-[var(--fg-muted)]">
                        <p>هدف: <b className="text-[var(--fg)]">{detail.profile?.learningGoal || '—'}</b></p>
                        <p>سطح تعیین‌شده: <b className="text-[var(--fg)]">{detail.user.placementLevel}</b> · هدف روزانه <b className="text-[var(--fg)]">{toPersianDigits(detail.user.dailyGoalMinutes)} دقیقه</b></p>
                        <p>علاقه‌مندی‌ها: <b className="text-[var(--fg)]">{(detail.profile?.interests || '—').split(',').join('، ')}</b></p>
                        <p>کلاس‌ها: {detail.classes.length ? detail.classes.map((c) => c.name).join('، ') : '—'}</p>
                        <p>گرامرهای فعال: {detail.grammar.length ? detail.grammar.slice(0, 3).map((g) => `${g.titleFa} (${toPersianDigits(Math.round(g.mastery))}٪)`).join(' · ') : '—'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : detailTab === 'progress' ? (
                <div className="space-y-3">
                  <div className="card overflow-hidden">
                    <p className="border-b bg-[var(--bg-soft)] px-3 py-2 text-xs font-bold">درس‌های اخیر</p>
                    <div className="divide-y">
                      {detail.lessons.length === 0 ? <p className="p-4 text-center text-[11px] text-[var(--fg-muted)]">هنوز درسی شروع نشده.</p> : detail.lessons.map((l) => (
                        <div key={l.lessonId} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                          <div className="min-w-0">
                            <p className="truncate font-bold">{l.titleFa || l.lessonId}</p>
                            <p className="en-block text-[10px] text-[var(--fg-muted)]" dir="ltr">{l.lessonId}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className={cn('badge text-[9px]', l.status === 'completed' ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400' : 'bg-amber-500/10 text-amber-600')}>{l.status === 'completed' ? 'تکمیل' : 'در جریان'}</span>
                            <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(l.score))}٪ · {toPersianDigits(l.attempts)} تلاش</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  {detail.grammar.length ? (
                    <div className="card p-3">
                      <p className="mb-2 text-xs font-bold">تسلط گرامری</p>
                      <div className="space-y-2">
                        {detail.grammar.map((g) => (
                          <div key={g.slug}>
                            <div className="mb-0.5 flex items-center justify-between text-[11px]">
                              <span className="font-bold">{g.titleFa}</span>
                              <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(g.mastery))}٪ · {toPersianDigits(g.correct)}/{toPersianDigits(g.attempts)}</span>
                            </div>
                            <ProgressBar value={g.mastery} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : detailTab === 'attempts' ? (
                <div className="space-y-3">
                  <div className="card overflow-hidden">
                    <p className="border-b bg-[var(--bg-soft)] px-3 py-2 text-xs font-bold">تلاش‌های درس (نمره‌دهی سرور)</p>
                    <div className="divide-y">
                      {detail.attempts.length === 0 ? <p className="p-4 text-center text-[11px] text-[var(--fg-muted)]">تلاشی ثبت نشده.</p> : detail.attempts.map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                          <div className="min-w-0">
                            <p className="truncate font-bold">{a.titleFa || a.lessonId}</p>
                            <p className="text-[10px] text-[var(--fg-muted)]">{timeAgoFa(a.startedAt)} · {toPersianDigits(a.correctCount)}/{toPersianDigits(a.totalGraded)} پاسخ درست</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className={cn('badge text-[9px]', a.status === 'completed' ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400' : 'bg-amber-500/10 text-amber-600')}>{a.status === 'completed' ? 'تکمیل' : 'باز'}</span>
                            <span className="font-bold">{toPersianDigits(Math.round(a.score))}٪</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="card overflow-hidden">
                    <p className="border-b bg-[var(--bg-soft)] px-3 py-2 text-xs font-bold">فعالیت‌های اخیر</p>
                    <div className="divide-y">
                      {detail.activity.length === 0 ? <p className="p-4 text-center text-[11px] text-[var(--fg-muted)]">فعالیتی ثبت نشده.</p> : detail.activity.map((a, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                          <div className="min-w-0"><p className="truncate font-bold">{a.labelFa}</p><p className="text-[10px] text-[var(--fg-muted)]">{timeAgoFa(a.createdAt)}</p></div>
                          <span className="shrink-0 text-[var(--fg-muted)]">+{toPersianDigits(a.xp)} XP{a.score != null ? ` · ${toPersianDigits(Math.round(a.score))}٪` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="card space-y-3 p-3">
                    <p className="flex items-center gap-2 text-xs font-bold"><KeyRound className="h-4 w-4 text-amber-500" /> بازنشانی رمز عبور</p>
                    <p className="text-[11px] leading-6 text-[var(--fg-muted)]">رمز جدید را وارد کن؛ همهٔ نشست‌های فعال کاربر بلافاصله باطل می‌شوند.</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input en flex-1" dir="ltr" placeholder="رمز جدید (حداقل ۸ کاراکتر، حرف + عدد)" />
                      <button onClick={resetPassword} disabled={actionBusy === 'pw'} className="btn-primary btn-sm">{actionBusy === 'pw' ? <Spinner className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />} تغییر رمز</button>
                    </div>
                  </div>
                  <div className="card space-y-3 p-3">
                    <p className="flex items-center gap-2 text-xs font-bold"><Bell className="h-4 w-4 text-brand-500" /> ارسال اعلان به این کاربر</p>
                    <input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} className="input" placeholder="عنوان اعلان" maxLength={120} />
                    <textarea value={notifBody} onChange={(e) => setNotifBody(e.target.value)} rows={2} className="input resize-none" placeholder="متن اعلان" maxLength={600} />
                    <button onClick={sendNotify} disabled={actionBusy === 'notify'} className="btn-primary btn-sm">{actionBusy === 'notify' ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} ارسال اعلان</button>
                  </div>
                  <div className="card flex flex-wrap items-center justify-between gap-2 p-3">
                    <div>
                      <p className="flex items-center gap-2 text-xs font-bold"><LogOut className="h-4 w-4 text-rose-500" /> باطل‌کردن همهٔ نشست‌ها</p>
                      <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">کاربر در همهٔ دستگاه‌ها از حساب خارج می‌شود.</p>
                    </div>
                    <button onClick={revokeSessions} disabled={actionBusy === 'revoke'} className="btn-danger btn-sm">{actionBusy === 'revoke' ? <Spinner className="h-4 w-4" /> : <LogOut className="h-4 w-4" />} باطل‌سازی نشست‌ها</button>
                  </div>
                  {detail.notifications.length ? (
                    <div className="card overflow-hidden">
                      <p className="border-b bg-[var(--bg-soft)] px-3 py-2 text-xs font-bold">اعلان‌های اخیر کاربر</p>
                      <div className="divide-y">
                        {detail.notifications.map((n) => (
                          <div key={n.id} className="px-3 py-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2"><p className="font-bold">{n.titleFa}</p><span className="text-[10px] text-[var(--fg-subtle)]">{timeAgoFa(n.createdAt)}</span></div>
                            <p className="mt-0.5 text-[var(--fg-muted)]">{n.bodyFa}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          )
        ) : null}
      </Modal>
    </div>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-[var(--bg-soft)] p-3">
      <p className="text-[10px] text-[var(--fg-muted)]">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold">{value}</p>
      {hint ? <p className="text-[10px] text-[var(--fg-subtle)]">{hint}</p> : null}
    </div>
  );
}

type TabDetail = DetailTab;
