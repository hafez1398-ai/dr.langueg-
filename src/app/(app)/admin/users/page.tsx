'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Users, Search, Shield, UserCheck, Ban, CheckCircle2, ChevronRight, ChevronLeft, Save, Filter } from 'lucide-react';
import { apiGet, apiPatch } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, Avatar, Modal, EmptyState, LevelBadge, ProgressBar } from '@/components/ui';
import { toPersianDigits, formatFaDate } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface AdminUser {
  id: number; name: string; email: string; role: string; level: string; plan: string; status: string; xp: number; streak: number;
  avatarColor: string; createdAt: string; completedLessons: number; vocabCount: number;
}
interface UsersResponse { users: AdminUser[]; total: number; page: number; pages: number; pageSize: number }

const ROLE_FA: Record<string, string> = { student: 'زبان‌آموز', teacher: 'معلم', admin: 'مدیر' };
const PLAN_FA: Record<string, string> = { free: 'رایگان', pro: 'حرفه‌ای', premium: 'ویژه' };
const ROLE_COLOR: Record<string, string> = { student: 'bg-brand-500/10 text-brand-600 dark:text-brand-300', teacher: 'bg-violet-500/10 text-violet-600 dark:text-violet-300', admin: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' };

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
    setForm({ name: u.name, role: u.role, status: u.status, plan: u.plan, level: u.level, dailyGoalMinutes: 15 });
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await apiPatch(`/api/admin/users/${editing.id}`, form);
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

  return (
    <div>
      <PageHeader title="مدیریت کاربران" subtitle="جستجو، تغییر نقش، اشتراک، سطح و وضعیت دسترسی کاربران" icon={<Users className="h-6 w-6" />} />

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
                      <p className="truncate text-sm font-bold">{u.name}</p>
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
                  {[5, 10, 15, 20, 30, 45, 60].map((g) => <option key={g} value={g}>{g} دقیقه</option>)}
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
    </div>
  );
}
