'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  GraduationCap, Users, Plus, Copy, Check, ClipboardList, CalendarDays, BookOpen, Send, TrendingUp, AlertCircle,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, Modal, EmptyState, Avatar, ProgressBar, LevelBadge } from '@/components/ui';
import { toPersianDigits, formatFaDate, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface Member {
  id: number; name: string; email: string; level: string; xp: number; streak: number; avatarColor: string;
  completedLessons: number; avgScore: number; weekMinutes: number;
}
interface ClassInfo { id: number; name: string; description: string; level: string; inviteCode: string; membersCount: number; members: Member[] }
interface LessonOpt { id: string; titleFa: string; titleEn: string; cefr: string; type: string }
interface Assignment {
  id: number; classId: number; lessonId: string | null; title: string; description: string; dueDate: string | null;
  createdAt: string; className: string; lessonTitle: string | null; total: number; completed: number;
}

export default function TeacherPage() {
  const { success, error: toastError } = useToast();
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [lessons, setLessons] = useState<LessonOpt[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [openClass, setOpenClass] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ classId: '', lessonId: '', title: '', description: '', dueDate: '' });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, a] = await Promise.all([
        apiGet<{ classes: ClassInfo[]; lessons: LessonOpt[] }>('/api/teacher'),
        apiGet<{ assignments: Assignment[] }>('/api/teacher/assignments'),
      ]);
      setClasses(t.classes);
      setLessons(t.lessons);
      setAssignments(a.assignments);
      if (t.classes.length && openClass === null) setOpenClass(t.classes[0].id);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError, openClass]);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const openAssignmentModal = (classId?: number) => {
    setForm({ classId: classId ? String(classId) : classes[0] ? String(classes[0].id) : '', lessonId: '', title: '', description: '', dueDate: '' });
    setShowNew(true);
  };

  const pickLesson = (lessonId: string) => {
    const l = lessons.find((x) => x.id === lessonId);
    setForm((f) => ({ ...f, lessonId, title: f.title || (l ? l.titleFa : '') }));
  };

  const createAssignment = async () => {
    if (!form.classId || !form.title.trim()) return;
    setCreating(true);
    try {
      await apiPost('/api/teacher/assignments', {
        classId: Number(form.classId), lessonId: form.lessonId || undefined, title: form.title.trim(),
        description: form.description.trim(), dueDate: form.dueDate || undefined,
      });
      success('تکلیف ایجاد شد', 'برای همهٔ اعضای کلاس به‌صورت «در انتظار» ثبت شد.');
      setShowNew(false);
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const totalStudents = new Set(classes.flatMap((c) => c.members.map((m) => m.id))).size;
  const activeThisWeek = new Set(classes.flatMap((c) => c.members.filter((m) => m.weekMinutes > 0).map((m) => m.id))).size;
  const current = classes.find((c) => c.id === openClass);

  return (
    <div>
      <PageHeader
        title="پنل معلم"
        subtitle="کلاس‌ها، زبان‌آموزان، پیشرفت هفتگی و تکالیف — همه در یک نگاه"
        icon={<GraduationCap className="h-6 w-6" />}
        actions={<button onClick={() => openAssignmentModal()} disabled={!classes.length} className="btn-primary"><Plus className="h-4 w-4" /> تکلیف جدید</button>}
      />

      {classes.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title="هنوز کلاسی نداری"
          description="مدیر سیستم می‌تواند از بخش «کلاس‌ها» در پنل مدیریت، کلاس جدید بسازد و تو را به‌عنوان معلم آن انتخاب کند."
          action={<Link href="/admin/classes" className="btn-primary">رفتن به مدیریت کلاس‌ها</Link>}
        />
      ) : (
        <div className="space-y-6">
          {/* KPI */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500/10 text-brand-500"><Users className="h-5 w-5" /></span>
              <div><p className="text-xl font-black">{toPersianDigits(totalStudents)}</p><p className="text-[11px] text-[var(--fg-muted)]">زبان‌آموز</p></div>
            </div>
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-500/10 text-accent-500"><TrendingUp className="h-5 w-5" /></span>
              <div><p className="text-xl font-black">{toPersianDigits(activeThisWeek)}</p><p className="text-[11px] text-[var(--fg-muted)]">فعال در ۷ روز اخیر</p></div>
            </div>
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-500/10 text-violet-500"><ClipboardList className="h-5 w-5" /></span>
              <div><p className="text-xl font-black">{toPersianDigits(assignments.length)}</p><p className="text-[11px] text-[var(--fg-muted)]">تکلیف</p></div>
            </div>
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-500/10 text-amber-500"><GraduationCap className="h-5 w-5" /></span>
              <div><p className="text-xl font-black">{toPersianDigits(classes.length)}</p><p className="text-[11px] text-[var(--fg-muted)]">کلاس</p></div>
            </div>
          </div>

          {/* Classes */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-1">
              {classes.map((c) => (
                <button key={c.id} onClick={() => setOpenClass(c.id)} className={cn('card w-full p-4 text-right transition', openClass === c.id ? 'border-brand-500 ring-4 ring-brand-500/10' : 'hover:border-brand-300')}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold">{c.name}</p>
                    <LevelBadge level={c.level} />
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{toPersianDigits(c.membersCount)} زبان‌آموز</p>
                  <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[var(--bg-soft)] px-2.5 py-1.5">
                    <span className="text-[10px] text-[var(--fg-muted)]">کد دعوت:</span>
                    <span className="en flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-300" dir="ltr">{c.inviteCode} {copied === c.inviteCode ? <Check className="h-3 w-3 text-accent-500" /> : null}</span>
                  </div>
                </button>
              ))}
              <button onClick={() => openAssignmentModal()} className="btn-soft w-full"><Plus className="h-4 w-4" /> ساخت تکلیف برای کلاس</button>
            </div>

            {/* Members */}
            <div className="card p-5 lg:col-span-2">
              {current ? (
                <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold">{current.name}</h2>
                      <p className="text-[11px] text-[var(--fg-muted)]">{current.description}</p>
                    </div>
                    <button onClick={() => copy(current.inviteCode)} className="btn-ghost btn-sm">
                      {copied === current.inviteCode ? <Check className="h-3.5 w-3.5 text-accent-500" /> : <Copy className="h-3.5 w-3.5" />} کپی کد دعوت <span className="en" dir="ltr">{current.inviteCode}</span>
                    </button>
                  </div>
                  {current.members.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-6 text-center text-xs text-[var(--fg-muted)]">هنوز زبان‌آموزی به این کلاس نپیوسته. کد دعوت را با آن‌ها به اشتراک بگذار.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {current.members.map((m, i) => (
                        <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex flex-col gap-3 rounded-2xl bg-[var(--bg-soft)] p-3.5 sm:flex-row sm:items-center">
                          <div className="flex items-center gap-3">
                            <Avatar name={m.name} color={m.avatarColor} size={40} />
                            <div>
                              <p className="text-sm font-bold">{m.name} {m.weekMinutes === 0 ? <span className="badge bg-rose-500/10 text-[9px] text-rose-500"><AlertCircle className="h-3 w-3" /> غیرفعال این هفته</span> : null}</p>
                              <p className="en text-[11px] text-[var(--fg-muted)]" dir="ltr">{m.email}</p>
                            </div>
                          </div>
                          <div className="flex flex-1 flex-wrap items-center justify-end gap-2 text-[11px]">
                            <LevelBadge level={m.level} />
                            <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">{toPersianDigits(m.completedLessons)} درس</span>
                            <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">میانگین {toPersianDigits(Math.round(m.avgScore))}٪</span>
                            <span className="badge bg-amber-500/10 text-amber-600 dark:text-amber-400">{toPersianDigits(m.weekMinutes)} دقیقه/هفته</span>
                            <span className="badge bg-orange-500/10 text-orange-600 dark:text-orange-400">🔥 {toPersianDigits(m.streak)}</span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </>
              ) : <p className="text-xs text-[var(--fg-muted)]">یک کلاس را انتخاب کن.</p>}
            </div>
          </div>

          {/* Assignments */}
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ClipboardList className="h-5 w-5 text-violet-500" /> تکالیف ثبت‌شده</h2>
            {assignments.length === 0 ? (
              <div className="card p-6 text-center text-xs text-[var(--fg-muted)]">هنوز تکلیفی نساخته‌ای. با دکمهٔ «تکلیف جدید» اولین تکلیف را بساز.</div>
            ) : (
              <div className="space-y-2.5">
                {assignments.map((a) => {
                  const pct = a.total ? Math.round((a.completed / a.total) * 100) : 0;
                  return (
                    <div key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-500/10 text-violet-500"><ClipboardList className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold">{a.title}</p>
                          <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{a.className}</span>
                          {a.dueDate ? <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)]"><CalendarDays className="h-3 w-3" /> {formatFaDate(a.dueDate, { year: 'numeric', month: 'long', day: 'numeric' })}</span> : null}
                        </div>
                        {a.lessonTitle ? <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--fg-muted)]"><BookOpen className="h-3 w-3" /> درس: {a.lessonTitle}</p> : null}
                        {a.description ? <p className="mt-1 text-xs text-[var(--fg-muted)]">{a.description}</p> : null}
                        <p className="mt-1 text-[10px] text-[var(--fg-subtle)]">ایجاد {timeAgoFa(a.createdAt)}</p>
                      </div>
                      <div className="w-full sm:w-40">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--fg-muted)]">
                          <span>انجام‌شده</span><span>{toPersianDigits(a.completed)}/{toPersianDigits(a.total)}</span>
                        </div>
                        <ProgressBar value={pct} className="h-1.5" color="linear-gradient(90deg,#8b5cf6,#12b98f)" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New assignment modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="ساخت تکلیف جدید" size="md">
        <div className="space-y-4">
          <div>
            <label className="label">کلاس</label>
            <select value={form.classId} onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))} className="input">
              <option value="">انتخاب کلاس…</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">درس مرتبط (اختیاری — با کامل شدن درس، تکلیف خودکار «انجام‌شده» می‌شود)</label>
            <select value={form.lessonId} onChange={(e) => pickLesson(e.target.value)} className="input">
              <option value="">بدون درس خاص</option>
              {lessons.map((l) => <option key={l.id} value={l.id}>{l.cefr} — {l.titleFa}</option>)}
            </select>
          </div>
          <div>
            <label className="label">عنوان تکلیف *</label>
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="input" placeholder="مثلاً: تمرین زمان گذشته تا پایان هفته" maxLength={120} />
          </div>
          <div>
            <label className="label">توضیحات</label>
            <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} className="input resize-none" maxLength={500} placeholder="راهنمایی برای زبان‌آموزان…" />
          </div>
          <div>
            <label className="label">مهلت (اختیاری)</label>
            <input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} className="input" />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowNew(false)} className="btn-ghost flex-1">انصراف</button>
            <button onClick={createAssignment} disabled={!form.classId || !form.title.trim() || creating} className="btn-primary flex-1">
              {creating ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} ثبت تکلیف
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
