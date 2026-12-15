'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Users, Plus, Copy, Check, Clock, CheckCircle2, Circle, BookOpen, ArrowLeft, GraduationCap, CalendarDays } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, EmptyState, Spinner, Modal, ProgressBar } from '@/components/ui';
import { toPersianDigits, formatFaDate } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface ClassItem { id: number; name: string; description: string; level: string; inviteCode: string; teacherName: string | null }
interface Assignment {
  id: number; classId: number; lessonId: string | null; title: string; description: string; dueDate: string | null;
  className: string; lessonTitle: string | null; status: string; completedAt: string | null;
}
interface ClassesResponse { classes: ClassItem[]; assignments: Assignment[] }

export default function ClassesPage() {
  const { success, error: toastError, info } = useToast();
  const [data, setData] = useState<ClassesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showJoin, setShowJoin] = useState(false);
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await apiGet<ClassesResponse>('/api/classes');
      setData(d);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const join = async () => {
    if (!code.trim() || joining) return;
    setJoining(true);
    try {
      const res = await apiPost<{ className: string }>('/api/classes', { inviteCode: code.trim() });
      success('به کلاس پیوستی!', `اکنون عضو کلاس «${res.className}» هستی.`);
      setShowJoin(false);
      setCode('');
      await load();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setJoining(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      info('کپی نشد', 'کد را دستی یادداشت کن.');
    }
  };

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  const classes = data?.classes || [];
  const assignments = data?.assignments || [];
  const pending = assignments.filter((a) => a.status !== 'completed');
  const done = assignments.filter((a) => a.status === 'completed');

  return (
    <div>
      <PageHeader
        title="کلاس‌های من"
        subtitle="به کلاس معلمت بپیوند، تکالیف را ببین و پیشرفتش را دنبال کن"
        icon={<Users className="h-6 w-6" />}
        actions={<button onClick={() => setShowJoin(true)} className="btn-primary"><Plus className="h-4 w-4" /> پیوستن به کلاس با کد دعوت</button>}
      />

      {classes.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-8 w-8" />}
          title="هنوز عضو هیچ کلاسی نیستی"
          description="اگر معلمت کد دعوت کلاس را به تو داده، با دکمهٔ بالا به کلاس بپیوند. (برای آزمایش: کد LINGUA-A2-2026)"
          action={<button onClick={() => setShowJoin(true)} className="btn-primary"><Plus className="h-4 w-4" /> وارد کردن کد دعوت</button>}
        />
      ) : (
        <div className="space-y-6">
          {/* Classes */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((c, i) => (
              <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500/10 text-brand-500"><Users className="h-5 w-5" /></span>
                    <div>
                      <h3 className="text-sm font-extrabold">{c.name}</h3>
                      <p className="text-[11px] text-[var(--fg-muted)]">معلم: {c.teacherName || '—'} · سطح {c.level}</p>
                    </div>
                  </div>
                  <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{toPersianDigits(assignments.filter((a) => a.classId === c.id).length)} تکلیف</span>
                </div>
                {c.description ? <p className="mt-2.5 text-xs leading-6 text-[var(--fg-muted)]">{c.description}</p> : null}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                  <span className="text-[11px] text-[var(--fg-muted)]">کد دعوت کلاس:</span>
                  <button onClick={() => copy(c.inviteCode)} className="en inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline dark:text-brand-300" dir="ltr">
                    {c.inviteCode} {copied === c.inviteCode ? <Check className="h-3.5 w-3.5 text-accent-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Assignments */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold"><BookOpen className="h-5 w-5 text-accent-500" /> تکالیف کلاس</h2>
              <span className="text-xs text-[var(--fg-muted)]">{toPersianDigits(pending.length)} در انتظار · {toPersianDigits(done.length)} انجام‌شده</span>
            </div>
            {assignments.length === 0 ? (
              <div className="card p-6 text-center text-xs text-[var(--fg-muted)]">هنوز تکلیفی برای کلاس‌هایت ثبت نشده است.</div>
            ) : (
              <div className="space-y-2.5">
                {[...pending, ...done].map((a) => {
                  const isDone = a.status === 'completed';
                  const overdue = !isDone && a.dueDate && new Date(a.dueDate).getTime() < Date.now();
                  return (
                    <div key={a.id} className={cn('card flex flex-col gap-3 p-4 sm:flex-row sm:items-center', isDone && 'opacity-80')}>
                      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', isDone ? 'bg-accent-500 text-white' : overdue ? 'bg-rose-500/10 text-rose-500' : 'bg-brand-500/10 text-brand-500')}>
                        {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn('text-sm font-bold', isDone && 'text-[var(--fg-muted)]')}>{a.title}</p>
                          <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{a.className}</span>
                          {isDone ? <span className="badge bg-accent-500/10 text-[10px] text-accent-600 dark:text-accent-400">انجام شد</span> : overdue ? <span className="badge bg-rose-500/10 text-[10px] text-rose-500">مهلت گذشته</span> : <span className="badge bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400">در انتظار</span>}
                        </div>
                        {a.description ? <p className="mt-1 text-xs leading-6 text-[var(--fg-muted)]">{a.description}</p> : null}
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--fg-subtle)]">
                          {a.lessonTitle ? <span className="inline-flex items-center gap-1"><BookOpen className="h-3 w-3" /> درس: {a.lessonTitle}</span> : null}
                          {a.dueDate ? <span className={cn('inline-flex items-center gap-1', overdue && !isDone && 'font-bold text-rose-500')}><CalendarDays className="h-3 w-3" /> مهلت: {formatFaDate(a.dueDate, { year: 'numeric', month: 'long', day: 'numeric' })}</span> : null}
                          {isDone && a.completedAt ? <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> انجام در {formatFaDate(a.completedAt, { month: 'long', day: 'numeric' })}</span> : null}
                        </div>
                      </div>
                      {a.lessonId ? (
                        <Link href={`/lessons/${a.lessonId}`} className={cn('btn shrink-0', isDone ? 'btn-ghost' : 'btn-primary')}>
                          {isDone ? 'مرور درس' : 'انجام تکلیف'} <ArrowLeft className="h-4 w-4" />
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={showJoin} onClose={() => setShowJoin(false)} title="پیوستن به کلاس" size="sm">
        <p className="text-xs leading-6 text-[var(--fg-muted)]">کد دعوتی که معلمت داده را وارد کن (حروف بزرگ و کوچک فرقی ندارد).</p>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="input en mt-3 text-center text-base font-bold tracking-widest" dir="ltr" placeholder="LINGUA-XX-2026" onKeyDown={(e) => { if (e.key === 'Enter') join(); }} autoFocus />
        <div className="mt-4 flex gap-2">
          <button onClick={() => setShowJoin(false)} className="btn-ghost flex-1">انصراف</button>
          <button onClick={join} disabled={!code.trim() || joining} className="btn-primary flex-1">{joining ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />} پیوستن</button>
        </div>
      </Modal>
    </div>
  );
}
