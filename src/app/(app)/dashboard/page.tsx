'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Flame, Zap, Clock, Target, BookOpen, Languages, MessagesSquare, AudioLines, Bot, BookText, ArrowLeft, CheckCircle2,
  Circle, RefreshCw, Sparkles, TrendingUp, AlertTriangle, Trophy, Play, GraduationCap, BrainCircuit, Mic,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { ProgressRing, ProgressBar, StatCard, Avatar } from '@/components/ui';
import { DynIcon } from '@/components/icons';
import { toPersianDigits, faOrdinal } from '@/lib/persian';
import {  CEFR_META, SKILL_META, type Cefr , formatMinutes } from '@/lib/utils';
import { dailyPlanIcon } from '@/lib/client-utils';

interface PlanItem {
  id: string; kind: string; titleFa: string; subtitleFa: string; href: string; minutes: number; xp: number;
  priority: string; reasonFa: string; count?: number;
}
interface LevelRequirement { id: string; labelFa: string; met: boolean; have: number; need: number; unitFa: string }
interface LevelAssessmentData {
  currentLevel: string; baselineLevel: string; proposedLevel: string;
  nextLevel: string | null; readyForNext: boolean; overall: number;
  skillsOkCount: number; skillsTotal: number;
  requirements: LevelRequirement[];
  evidence: { points: number; activeDays: number; recentAccuracy: number; accuracySample: number };
}
interface DashboardData {
  user: { id: number; name: string; level: string; xp: number; streak: number; longest_streak: number; daily_goal_minutes: number; plan: string };
  levelMeta: { fa: string; en: string; color: string; descFa: string };
  progressPercent: number;
  levelAssessment: LevelAssessmentData;
  readiness: { ready: boolean; nextLevel: string | null; overall: number; gaps: Array<{ skill: string; score: number; required: number; gap: number }> };
  skills: Array<{ skill: string; score: number; level: string }>;
  stats: { vocabLearning: number; vocabReview: number; vocabMastered: number; vocabDue: number; lessonsCompleted: number; conversations: number; storiesCompleted: number; pronunciationAttempts: number; accuracy: number; totalMinutes: number; activeDays: number };
  plan: { items: PlanItem[]; totalMinutes: number; totalXp: number; completed: string[]; summaryFa: string };
  todayMinutes: number;
  dailyGoalProgress: number;
  activity: Array<{ day: string; minutes: number; xp: number; items: number }>;
  dip: { hasDip: boolean; messageFa: string; daysInactive: number };
  predictions: Array<{ skill: string; labelFa: string; probability: number; reasonFa: string }>;
  next: PlanItem | null;
  achievements: { unlocked: number; total: number; recent: Array<{ id: string; title_fa: string; description_fa: string; icon: string; xp: number; unlocked_at: string }> };
  dueReviews: number;
  overduePlans: number;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const { success, error: toastError } = useToast();

  const load = useCallback(async () => {
    try {
      const d = await apiGet<DashboardData>('/api/dashboard');
      setData(d);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در دریافت اطلاعات');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const regenerate = async () => {
    setRegenerating(true);
    try {
      await apiPost('/api/dashboard/plan', { action: 'regenerate' });
      await load();
      success('برنامه به‌روز شد', 'برنامهٔ امروز بر اساس وضعیت فعلی تو بازسازی شد.');
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setRegenerating(false);
    }
  };

  if (error) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-rose-500">{error}</p>
        <button onClick={load} className="btn-primary mt-4">تلاش دوباره</button>
      </div>
    );
  }
  if (!data) return <DashboardSkeleton />;

  const { user, levelMeta, stats, plan, skills, readiness, levelAssessment } = data;
  const completedSet = new Set(plan.completed);
  const doneCount = plan.items.filter((i) => completedSet.has(i.id)).length;
  const levelIdx = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(user.level);
  const maxMinutes = Math.max(10, ...data.activity.map((a) => a.minutes));

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 p-5 text-white shadow-glow sm:p-7">
        <div className="absolute -left-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-20 right-1/3 h-56 w-56 rounded-full bg-accent-300/20 blur-2xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <ProgressRing value={data.dailyGoalProgress} size={92} stroke={8} color="#fbbf24" trackColor="rgba(255,255,255,.18)">
                <div className="text-center">
                  <p className="text-lg font-black leading-none">{toPersianDigits(data.todayMinutes)}</p>
                  <p className="mt-0.5 text-[9px] text-white/75">از {toPersianDigits(user.daily_goal_minutes)} دقیقه</p>
                </div>
              </ProgressRing>
            </div>
            <div>
              <p className="text-xs font-medium text-white/75">سلام، {user.name} 👋</p>
              <h1 className="mt-1 text-xl font-black sm:text-2xl">
                سطح <span className="text-gold-400">{user.level}</span> — {levelMeta.fa}
              </h1>
              <p className="mt-1 max-w-md text-xs leading-5 text-white/80">{levelMeta.descFa}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold"><Flame className="h-3.5 w-3.5 text-orange-300" /> {toPersianDigits(user.streak)} روز پیوسته</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold"><Zap className="h-3.5 w-3.5 text-yellow-300" /> {toPersianDigits(user.xp.toLocaleString('en-US'))} XP</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold"><Clock className="h-3.5 w-3.5" /> {formatMinutes(stats.totalMinutes)} یادگیری</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
            {data.next ? (
              <Link href={data.next.href} className="btn bg-white px-5 text-base font-bold text-brand-700 hover:bg-white/90">
                <Play className="h-4 w-4" /> ادامه: {data.next.titleFa.length > 24 ? data.next.titleFa.slice(0, 24) + '…' : data.next.titleFa}
              </Link>
            ) : null}
            <Link href="/placement" className="btn border border-white/30 bg-white/10 px-5 text-white hover:bg-white/20">
              <Target className="h-4 w-4" /> آزمون تعیین سطح
            </Link>
          </div>
        </div>
      </motion.section>

      {/* Level path */}
      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold"><TrendingUp className="h-4 w-4 text-brand-500" /> مسیر سطح‌ها</h2>
          <span className="text-xs text-[var(--fg-muted)]">آمادگی سطح بعد: {toPersianDigits(readiness.overall)}٪</span>
        </div>
        <div className="flex items-center">
          {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((lv, i) => {
            const meta = CEFR_META[lv as Cefr];
            const passed = i < levelIdx;
            const current = i === levelIdx;
            return (
              <div key={lv} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`grid h-11 w-11 place-items-center rounded-full text-xs font-black transition-all sm:h-12 sm:w-12 ${
                      passed ? 'text-white shadow-md' : current ? 'text-white shadow-glow ring-4 ring-brand-500/20' : 'border-2 border-dashed text-[var(--fg-subtle)]'
                    }`}
                    style={passed || current ? { background: current ? `linear-gradient(135deg, ${meta.color}, ${meta.color}cc)` : 'linear-gradient(135deg,#12b98f,#0ea5e9)' } : undefined}
                  >
                    {passed ? <CheckCircle2 className="h-5 w-5" /> : lv}
                  </div>
                  <span className={`text-[10px] font-semibold sm:text-xs ${current ? 'text-brand-600 dark:text-brand-300' : 'text-[var(--fg-muted)]'}`}>
                    {current ? `${meta.fa} (فعلی)` : meta.fa}
                  </span>
                </div>
                {i < 5 ? (
                  <div className="mx-1 mb-5 h-1 flex-1 rounded-full bg-black/5 dark:bg-white/10 sm:mx-2">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: passed ? '100%' : current ? `${Math.min(100, data.progressPercent)}%` : '0%', background: passed || current ? 'linear-gradient(90deg,#4562f0,#12b98f)' : 'transparent' }} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {levelAssessment?.nextLevel ? (
          <div className="mt-4 border-t pt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold">شرایط ارتقا به سطح {levelAssessment.nextLevel}</p>
              <span className="text-[11px] text-[var(--fg-muted)]">
                {toPersianDigits(levelAssessment.requirements.filter((r) => r.met).length)} از {toPersianDigits(levelAssessment.requirements.length)} شرط کامل است
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {levelAssessment.requirements.map((r) => (
                <div key={r.id} className={`rounded-xl p-2.5 text-[11px] ${r.met ? 'bg-accent-500/10' : 'bg-[var(--bg-soft)]'}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold">{r.labelFa}</span>
                    {r.met ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent-500" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-[var(--fg-subtle)]" />}
                  </div>
                  <p className="mt-1 text-[var(--fg-muted)]">{toPersianDigits(r.have)} از {toPersianDigits(r.need)} {r.unitFa}</p>
                  <ProgressBar value={r.need ? Math.min(100, (r.have / r.need) * 100) : 100} className="mt-1.5 h-1" color={r.met ? 'linear-gradient(90deg,#12b98f,#0ea5e9)' : undefined} />
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-[var(--fg-subtle)]">
              سطح با تمرین واقعی بالا می‌رود: تسلط بر همهٔ مهارت‌ها، {toPersianDigits(levelAssessment.requirements.find((r) => r.id === 'evidence')?.need ?? 0)} امتیاز شواهد تمرین، روزهای فعال و درس‌های سطح فعلی باید کامل شوند. با کم‌کاری هم سطح پایین می‌آید.
            </p>
          </div>
        ) : null}
      </section>

      {/* Dip alert */}
      {data.dip.hasDip ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <p className="font-bold text-amber-700 dark:text-amber-300">یادگیری در یک نگاه</p>
            <p className="mt-1 leading-6 text-[var(--fg-muted)]">{data.dip.messageFa}</p>
          </div>
        </div>
      ) : null}

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<Flame className="h-5 w-5" />} label="زنجیرهٔ روزانه" value={`${toPersianDigits(user.streak)} روز`} hint={`رکورد: ${toPersianDigits(user.longest_streak)} روز`} color="#f97316" delay={0} />
        <StatCard icon={<Languages className="h-5 w-5" />} label="واژگان آموخته‌شده" value={toPersianDigits(stats.vocabLearning + stats.vocabReview + stats.vocabMastered)} hint={`${toPersianDigits(stats.vocabMastered)} واژه در مرحلهٔ تسلط`} color="#4562f0" delay={50} />
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="درس‌های تکمیل‌شده" value={toPersianDigits(stats.lessonsCompleted)} hint={`دقت پاسخ‌ها: ${toPersianDigits(stats.accuracy)}٪`} color="#12b98f" delay={100} />
        <StatCard icon={<MessagesSquare className="h-5 w-5" />} label="جلسه‌های مکالمه" value={toPersianDigits(stats.conversations)} hint={`${toPersianDigits(stats.storiesCompleted)} داستان کامل‌شده`} color="#8b5cf6" delay={150} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today plan */}
        <section className="card p-5 lg:col-span-2">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> برنامهٔ امروز</h2>
            <button onClick={regenerate} disabled={regenerating} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-300">
              <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} /> بازسازی هوشمند
            </button>
          </div>
          <p className="mb-4 text-xs text-[var(--fg-muted)]">{plan.summaryFa} — حدود {formatMinutes(plan.totalMinutes)} · {toPersianDigits(plan.totalXp)} XP</p>

          <div className="mb-4 flex items-center gap-3">
            <ProgressBar value={plan.items.length ? (doneCount / plan.items.length) * 100 : 0} className="h-2.5" />
            <span className="shrink-0 text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(doneCount)} از {toPersianDigits(plan.items.length)}</span>
          </div>

          {plan.items.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-[var(--fg-muted)]">برنامه‌ای برای امروز نیست.</p>
          ) : (
            <div className="space-y-2.5">
              {plan.items.map((item, i) => {
                const done = completedSet.has(item.id);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`group flex items-center gap-3 rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-soft ${done ? 'bg-accent-500/[.05] opacity-80' : 'bg-[var(--bg-soft)]'}`}
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${done ? 'bg-accent-500 text-white' : 'bg-[var(--bg-card)] text-brand-500 shadow-sm ring-1 ring-[var(--border)]'}`}>
                      {done ? <CheckCircle2 className="h-5 w-5" /> : <DynIcon name={dailyPlanIcon(item.kind)} className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className={`truncate text-sm font-bold ${done ? 'line-through decoration-accent-500/50' : ''}`}>{item.titleFa}</p>
                        {item.priority === 'high' && !done ? <span className="badge bg-rose-500/10 px-1.5 py-0.5 text-[9px] text-rose-500">مهم</span> : null}
                      </div>
                      <p className="truncate text-xs text-[var(--fg-muted)]">{item.subtitleFa}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--fg-subtle)]">💡 {item.reasonFa}</p>
                    </div>
                    <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                      <span className="badge bg-[var(--bg-card)] text-[10px] text-[var(--fg-muted)] ring-1 ring-[var(--border)]"><Clock className="h-3 w-3" /> {toPersianDigits(item.minutes)} دقیقه</span>
                      <span className="badge bg-brand-500/10 text-[10px] text-brand-600 dark:text-brand-300">+{toPersianDigits(item.xp)} XP</span>
                    </div>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--fg-subtle)] transition group-hover:-translate-x-1 group-hover:text-brand-500" />
                  </Link>
                );
              })}
            </div>
          )}

          {data.dueReviews > 0 ? (
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-orange-500/10 px-4 py-3 text-xs">
              <span className="font-semibold text-orange-700 dark:text-orange-300">🔁 {toPersianDigits(data.dueReviews)} واژه آمادهٔ مرور فاصله‌دار است</span>
              <Link href="/vocabulary/review" className="font-bold text-orange-700 hover:underline dark:text-orange-300">شروع مرور</Link>
            </div>
          ) : null}
        </section>

        {/* Skill radar / mastery */}
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold"><Target className="h-4 w-4 text-accent-500" /> تسلط بر مهارت‌ها</h2>
          <div className="space-y-3.5">
            {skills.map((s) => {
              const meta = SKILL_META[s.skill] || { fa: s.skill, color: '#4562f0' };
              return (
                <div key={s.skill}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold"><span style={{ color: meta.color }}>{String((meta as { fa: string }).fa)}</span></span>
                    <span className="font-bold text-[var(--fg-muted)]">{toPersianDigits(Math.round(s.score))}٪</span>
                  </div>
                  <ProgressBar value={s.score} color={`linear-gradient(90deg, ${meta.color}, ${meta.color}aa)`} />
                </div>
              );
            })}
          </div>
          <Link href="/progress" className="btn-soft mt-5 w-full text-xs">مشاهدهٔ تحلیل کامل <ArrowLeft className="h-3.5 w-3.5" /></Link>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Weekly chart */}
        <section className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold"><TrendingUp className="h-4 w-4 text-brand-500" /> فعالیت ۱۴ روز اخیر</h2>
            <span className="text-xs text-[var(--fg-muted)]">دقیقهٔ یادگیری در روز</span>
          </div>
          <div className="flex h-40 items-end gap-1.5 sm:gap-2" dir="ltr">
            {data.activity.map((a, i) => (
              <div key={a.day} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  className="w-full max-w-[26px] rounded-t-lg bg-gradient-to-t from-brand-600 to-accent-400 transition-all duration-500 group-hover:opacity-80"
                  style={{ height: `${Math.max(3, (a.minutes / maxMinutes) * 100)}%`, opacity: a.minutes === 0 ? 0.25 : 1 }}
                />
                <span className="text-[9px] text-[var(--fg-subtle)]">{i % 2 === 0 || i === data.activity.length - 1 ? toPersianDigits(new Date(a.day + 'T12:00:00Z').getUTCDate()) : ''}</span>
                <div className="pointer-events-none absolute -top-8 z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10px] text-white group-hover:block">
                  {toPersianDigits(a.minutes)} دقیقه · {toPersianDigits(a.xp)} XP
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Predictions + achievements */}
        <section className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><BrainCircuit className="h-4 w-4 text-violet-500" /> پیش‌بینی چالش‌های بعدی</h2>
            {data.predictions.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">داده‌ای برای پیش‌بینی نیست.</p>
            ) : (
              <div className="space-y-2.5">
                {data.predictions.map((p) => (
                  <div key={p.skill} className="rounded-xl bg-[var(--bg-soft)] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{p.labelFa}</span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(p.probability * 100))}٪ احتمال مشکل</span>
                    </div>
                    <ProgressBar value={p.probability * 100} className="mt-2 h-1.5" color="linear-gradient(90deg,#8b5cf6,#ec4899)" />
                    <p className="mt-1.5 text-[11px] text-[var(--fg-subtle)]">{p.reasonFa}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold"><Trophy className="h-4 w-4 text-gold-500" /> دستاوردها</h2>
              <span className="text-xs text-[var(--fg-muted)]">{toPersianDigits(data.achievements.unlocked)} از {toPersianDigits(data.achievements.total)}</span>
            </div>
            <ProgressBar value={(data.achievements.unlocked / Math.max(1, data.achievements.total)) * 100} color="linear-gradient(90deg,#f59e0b,#fbbf24)" />
            <div className="mt-3 flex flex-wrap gap-2">
              {data.achievements.recent.length ? (
                data.achievements.recent.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1.5 rounded-xl bg-gold-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <DynIcon name={a.icon} className="h-3.5 w-3.5" /> {a.title_fa}
                  </span>
                ))
              ) : (
                <p className="text-xs text-[var(--fg-muted)]">هنوز نشانی نگرفته‌ای؛ اولین درس را کامل کن!</p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Quick access */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { href: '/conversation', label: 'آزمایشگاه مکالمه', icon: MessagesSquare, color: '#12b98f' },
          { href: '/pronunciation', label: 'آزمایشگاه تلفظ', icon: AudioLines, color: '#ec4899' },
          { href: '/tutor', label: 'معلم هوشمند', icon: Bot, color: '#4562f0' },
          { href: '/vocabulary/review', label: 'مرور واژگان', icon: Languages, color: '#f59e0b', badge: data.dueReviews ? toPersianDigits(data.dueReviews) : undefined },
          { href: '/stories', label: 'داستان‌ها', icon: BookText, color: '#8b5cf6' },
          { href: '/courses', label: 'همهٔ دوره‌ها', icon: GraduationCap, color: '#0ea5e9' },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.href} href={q.href} className="card hover-lift relative flex flex-col items-center gap-2 p-4 text-center">
              {q.badge ? <span className="absolute left-2 top-2 grid h-5 min-w-[20px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{q.badge}</span> : null}
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${q.color}1a`, color: q.color }}><Icon className="h-5 w-5" /></span>
              <span className="text-xs font-bold">{q.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Overdue hint */}
      {data.overduePlans > 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 text-center text-xs text-[var(--fg-muted)]">
          <Mic className="h-4 w-4 text-accent-500" /> {toPersianDigits(data.overduePlans)} روز برنامهٔ قبلی را کامل نکردی؛ اشکالی ندارد — از همین امروز ادامه بده. {faOrdinal(1)} قدم همین برنامهٔ امروز است.
        </p>
      ) : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-48 w-full rounded-3xl" />
      <div className="skeleton h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="skeleton h-96 lg:col-span-2" />
        <div className="skeleton h-96" />
      </div>
    </div>
  );
}
