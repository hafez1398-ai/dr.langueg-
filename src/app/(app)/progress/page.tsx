'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BarChart3, TrendingUp, Clock, Flame, Target, Trophy, BrainCircuit, AlertTriangle, CheckCircle2, Circle, Lock, Sparkles, Zap, Languages, BookOpen, Info,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { apiGet } from '@/lib/client-api';
import { PageHeader, ProgressBar, ProgressRing, StatCard, Spinner } from '@/components/ui';
import { DynIcon } from '@/components/icons';
import { toPersianDigits, shortDateFa } from '@/lib/persian';
import {  CEFR_META, SKILL_META, type Cefr , formatMinutes } from '@/lib/utils';
import { scoreColor } from '@/lib/client-utils';

interface LevelRequirement { id: string; labelFa: string; met: boolean; have: number; need: number; unitFa: string }
interface LevelAssessmentData {
  currentLevel: string; baselineLevel: string; proposedLevel: string;
  nextLevel: string | null; readyForNext: boolean; overall: number;
  skillsOkCount: number; skillsTotal: number;
  requirements: LevelRequirement[];
  evidence: { points: number; activeDays: number; recentAccuracy: number; accuracySample: number };
}
interface StatsData {
  outcome: { vocabLearned: number; vocabMastered: number; minutes: number; activeDays: number; lessonsCompleted: number };
  stats: { vocabLearning: number; vocabReview: number; vocabMastered: number; vocabDue: number; lessonsCompleted: number; conversations: number; storiesCompleted: number; pronunciationAttempts: number; accuracy: number; totalMinutes: number; activeDays: number };
  skills: Array<{ skill: string; score: number; level: string; meta: { fa: string; icon: string; color: string } }>;
  activity: Array<{ day: string; minutes: number; xp: number; items: number }>;
  readiness: { ready: boolean; nextLevel: string | null; overall: number; gaps: Array<{ skill: string; score: number; required: number; gap: number }> };
  levelAssessment: LevelAssessmentData;
  predictions: Array<{ skill: string; labelFa: string; probability: number; reasonFa: string }>;
  byKind: Array<{ kind: string; c: number; minutes: number; xp: number; labelFa: string }>;
  skillAccuracy: Array<{ skill: string; total: number; correct: number; accuracy: number }>;
  errorPatterns: Array<{ code: string; titleFa: string; count: number; explanationFa: string; lastExample: string | null; updatedAt: string }>;
  achievements: { unlocked: Array<{ id: string; title_fa: string; description_fa: string; icon: string; xp: number; unlocked_at: string }>; total: number };
}

const KIND_COLORS = ['#4562f0', '#12b98f', '#f59e0b', '#8b5cf6', '#ec4899', '#0ea5e9', '#ef4444', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];

export default function ProgressPage() {
  const [data, setData] = useState<StatsData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiGet<StatsData>(`/api/stats?days=${days}`).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [days]);

  if (!data && loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  if (!data) return <div className="card p-8 text-center text-sm text-[var(--fg-muted)]">اطلاعات پیشرفت در دسترس نیست.</div>;

  const { outcome, stats, skills, activity, readiness, levelAssessment, predictions, byKind, skillAccuracy, errorPatterns, achievements } = data;
  const chartData = activity.map((a) => ({ ...a, label: shortDateFa(a.day) }));
  const radarData = skills.map((s) => ({ skill: s.meta?.fa || SKILL_META[s.skill]?.fa || s.skill, score: Math.round(s.score), fullMark: 100 }));
  const kindData = byKind.filter((k) => k.minutes > 0 || k.c > 0).map((k) => ({ name: k.labelFa, value: k.minutes || k.c, xp: k.xp }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="تحلیل پیشرفت"
        subtitle="تصویر کامل یادگیری تو: زمان، تسلط بر مهارت‌ها، آمادگی سطح بعد، الگوهای خطا و دستاوردها"
        icon={<BarChart3 className="h-6 w-6" />}
        actions={
          <div className="flex rounded-xl bg-[var(--bg-soft)] p-1">
            {[7, 30, 90].map((d) => (
              <button key={d} onClick={() => setDays(d)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${days === d ? 'bg-[var(--bg-card)] text-brand-600 shadow-sm dark:text-brand-300' : 'text-[var(--fg-muted)]'}`}>
                {toPersianDigits(d)} روز
              </button>
            ))}
          </div>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<Clock className="h-5 w-5" />} label="زمان یادگیری" value={formatMinutes(outcome.minutes)} hint={`${toPersianDigits(outcome.activeDays)} روز فعال`} color="#4562f0" />
        <StatCard icon={<Languages className="h-5 w-5" />} label="واژگان آموخته‌شده" value={toPersianDigits(outcome.vocabLearned)} hint={`${toPersianDigits(outcome.vocabMastered)} در مرحلهٔ تسلط`} color="#12b98f" delay={50} />
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="درس‌های تکمیل‌شده" value={toPersianDigits(outcome.lessonsCompleted)} hint={`دقت پاسخ‌ها: ${toPersianDigits(stats.accuracy)}٪`} color="#8b5cf6" delay={100} />
        <StatCard icon={<Zap className="h-5 w-5" />} label="مکالمه و تلفظ" value={toPersianDigits(stats.conversations + stats.pronunciationAttempts)} hint={`${toPersianDigits(stats.conversations)} مکالمه · ${toPersianDigits(stats.pronunciationAttempts)} تلفظ`} color="#f59e0b" delay={150} />
      </div>

      {/* Readiness */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-5 sm:p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <ProgressRing value={readiness.overall} size={110} stroke={10} color={readiness.ready ? '#12b98f' : '#4562f0'}>
              <div className="text-center">
                <p className="text-2xl font-black leading-none">{toPersianDigits(readiness.overall)}٪</p>
                <p className="mt-0.5 text-[10px] text-[var(--fg-muted)]">آمادگی</p>
              </div>
            </ProgressRing>
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold"><Target className="h-5 w-5 text-brand-500" /> آمادگی سطح بعد</h2>
              {readiness.nextLevel ? (
                <p className="mt-1 text-sm text-[var(--fg-muted)]">
                  سطح {levelAssessment?.currentLevel || ''} به سطح {readiness.nextLevel} فقط با تمرین واقعی ارتقا پیدا می‌کند: هر پنج شرط زیر باید کامل شوند و آن‌وقت سطحت خودکار بالا می‌رود.
                </p>
              ) : (
                <p className="mt-1 text-sm text-[var(--fg-muted)]">در بالاترین سطح هستی — روی تثبیت و تسلط کامل تمرکز کن.</p>
              )}
              {readiness.nextLevel && levelAssessment ? (
                <Link href="/placement" className="btn-soft btn-sm mt-3"><Sparkles className="h-3.5 w-3.5" /> بازسنجی با آزمون تعیین سطح</Link>
              ) : null}
            </div>
          </div>

          {levelAssessment?.requirements?.length ? (
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {levelAssessment.requirements.map((r) => (
                <div key={r.id} className={`rounded-xl p-3 ${r.met ? 'bg-accent-500/10' : 'bg-[var(--bg-soft)]'}`}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-bold">{r.labelFa}</span>
                    {r.met ? <CheckCircle2 className="h-4 w-4 text-accent-500" /> : <Circle className="h-4 w-4 text-[var(--fg-subtle)]" />}
                  </div>
                  <p className="text-[11px] text-[var(--fg-muted)]">{toPersianDigits(r.have)} از {toPersianDigits(r.need)} {r.unitFa}</p>
                  <ProgressBar value={r.need ? Math.min(100, (r.have / r.need) * 100) : 100} className="mt-1.5 h-1.5" color={r.met ? 'linear-gradient(90deg,#12b98f,#0ea5e9)' : undefined} />
                </div>
              ))}
            </div>
          ) : null}

          {readiness.gaps.length ? (
            <div className="mt-5">
              <p className="mb-2 text-xs font-bold text-[var(--fg-muted)]">مهارت‌هایی که هنوز به آستانهٔ تسلط نرسیده‌اند:</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {readiness.gaps.map((g) => {
                  const meta = SKILL_META[g.skill] || { fa: g.skill, color: '#4562f0' };
                  return (
                    <div key={g.skill} className="rounded-xl bg-[var(--bg-soft)] p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-bold">{meta.fa}</span>
                        <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(g.score))}٪ / نیاز: {toPersianDigits(Math.round(g.required))}٪</span>
                      </div>
                      <ProgressBar value={(g.score / Math.max(1, g.required)) * 100} className="h-1.5" color={`linear-gradient(90deg, ${meta.color}, ${meta.color}aa)`} />
                      <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400">شکاف: {toPersianDigits(Math.round(g.gap))} واحد</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {levelAssessment?.evidence ? (
            <p className="mt-4 text-[11px] leading-5 text-[var(--fg-muted)]">
              شواهد فعلی تو: {toPersianDigits(levelAssessment.evidence.points)} امتیاز تمرین · {toPersianDigits(levelAssessment.evidence.activeDays)} روز فعال ·
              {' '}{toPersianDigits(levelAssessment.evidence.accuracySample)} پاسخ اخیر با دقت {toPersianDigits(levelAssessment.evidence.recentAccuracy)}٪
              {levelAssessment.baselineLevel ? ` · سطح پایه (تعیین سطح): ${levelAssessment.baselineLevel}` : ''}
            </p>
          ) : null}
        </div>
      </motion.section>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><TrendingUp className="h-4 w-4 text-brand-500" /> روند یادگیری روزانه</h2>
          <p className="mb-4 text-xs text-[var(--fg-muted)]">دقیقه‌های یادگیری در {toPersianDigits(days)} روز گذشته</p>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,130,170,.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} width={28} />
                <Tooltip
                  cursor={{ fill: 'rgba(69,98,240,.08)' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }}
                  formatter={(value: unknown, name: unknown) => [name === 'minutes' ? `${toPersianDigits(Number(value))} دقیقه` : toPersianDigits(Number(value)), name === 'minutes' ? 'زمان' : 'XP']}
                  labelFormatter={(l: unknown) => String(l)}
                />
                <Bar dataKey="minutes" fill="#4562f0" radius={[6, 6, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><Target className="h-4 w-4 text-accent-500" /> تسلط بر مهارت‌ها</h2>
          <p className="mb-2 text-xs text-[var(--fg-muted)]">ارزیابی هوشمند بر اساس پاسخ‌ها و فعالیت‌های تو</p>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <RadarChart data={radarData} outerRadius="70%">
                <PolarGrid stroke="rgba(120,130,170,.25)" />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="score" stroke="#4562f0" fill="#4562f0" fillOpacity={0.28} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Time by kind */}
        <section className="card p-5">
          <h2 className="mb-1 text-base font-bold">ترکیب فعالیت‌ها</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">چقدر روی هر نوع فعالیت وقت گذاشته‌ای</p>
          {kindData.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--fg-muted)]">هنوز فعالیتی ثبت نشده.</p>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={kindData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} stroke="none">
                    {kindData.map((_, i) => <Cell key={i} fill={KIND_COLORS[i % KIND_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: unknown, n: unknown) => [`${toPersianDigits(Math.round(Number(v)))} دقیقه`, String(n)]} contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Accuracy per skill */}
        <section className="card p-5">
          <h2 className="mb-1 text-base font-bold">دقت پاسخ‌ها به تفکیک مهارت</h2>
          <p className="mb-4 text-xs text-[var(--fg-muted)]">نسبت پاسخ‌های درست از سؤالات تمرین و گرامر</p>
          {skillAccuracy.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--fg-muted)]">هنوز سؤالی پاسخ نداده‌ای. <Link href="/practice" className="font-bold text-brand-600 hover:underline dark:text-brand-300">شروع تمرین</Link></p>
          ) : (
            <div className="space-y-3.5">
              {skillAccuracy.map((s) => {
                const meta = SKILL_META[s.skill] || { fa: s.skill, color: '#4562f0' };
                return (
                  <div key={s.skill}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold">{meta.fa}</span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(s.correct)} از {toPersianDigits(s.total)} · <span className="font-bold" style={{ color: scoreColor(s.accuracy) }}>{toPersianDigits(s.accuracy)}٪</span></span>
                    </div>
                    <ProgressBar value={s.accuracy} color={`linear-gradient(90deg, ${meta.color}, ${meta.color}aa)`} />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Error patterns */}
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><AlertTriangle className="h-4 w-4 text-amber-500" /> الگوهای خطای تو</h2>
          <p className="mb-4 text-xs text-[var(--fg-muted)]">خطاهای پرتکرار فارسی‌زبان که در نوشته‌ها و مکالمه‌هایت دیده شده — آگاه بودن، نیمی از درمان است!</p>
          {errorPatterns.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--fg-muted)]">هنوز الگوی خطایی ثبت نشده — در مکالمه یا معلم هوشمند انگلیسی بنویس تا تحلیل شود.</p>
          ) : (
            <div className="space-y-2.5">
              {errorPatterns.map((e, i) => (
                <div key={e.code} className="rounded-xl bg-[var(--bg-soft)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold">{e.titleFa}</p>
                    <span className="badge bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400">{toPersianDigits(e.count)} بار</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--fg-muted)]">{e.explanationFa}</p>
                  {i < 3 && e.lastExample ? <p className="en-block mt-1 rounded-lg bg-[var(--bg-card)] px-2 py-1 text-[11px] text-[var(--fg-muted)]" dir="ltr">{e.lastExample}</p> : null}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Predictions + achievements */}
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><BrainCircuit className="h-4 w-4 text-violet-500" /> پیش‌بینی چالش‌ها</h2>
            {predictions.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">دادهٔ کافی برای پیش‌بینی نیست — بیشتر تمرین کن.</p>
            ) : (
              <div className="space-y-2.5">
                {predictions.slice(0, 4).map((p) => (
                  <div key={p.skill} className="rounded-xl bg-[var(--bg-soft)] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{p.labelFa}</span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(Math.round(p.probability * 100))}٪</span>
                    </div>
                    <ProgressBar value={p.probability * 100} className="mt-2 h-1.5" color="linear-gradient(90deg,#8b5cf6,#ec4899)" />
                    <p className="mt-1.5 text-[11px] text-[var(--fg-subtle)]">{p.reasonFa}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold"><Trophy className="h-4 w-4 text-gold-500" /> دستاوردها</h2>
              <span className="text-xs text-[var(--fg-muted)]">{toPersianDigits(achievements.unlocked.length)} از {toPersianDigits(achievements.total)}</span>
            </div>
            <ProgressBar value={(achievements.unlocked.length / Math.max(1, achievements.total)) * 100} color="linear-gradient(90deg,#f59e0b,#fbbf24)" />
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {achievements.unlocked.slice(0, 8).map((a) => (
                <div key={a.id} className="flex items-center gap-2.5 rounded-xl bg-gold-400/10 p-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-400/20 text-amber-600 dark:text-amber-300"><DynIcon name={a.icon} className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{a.title_fa}</p>
                    <p className="truncate text-[10px] text-[var(--fg-muted)]">{a.description_fa}</p>
                  </div>
                </div>
              ))}
              {achievements.unlocked.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز نشانی نگرفته‌ای — با اولین درس شروع کن!</p> : null}
            </div>
          </section>
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-2xl border border-dashed p-4 text-[11px] leading-6 text-[var(--fg-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
        این تحلیل‌ها از موتور یادگیری تطبیقی LINGUA می‌آیند: هر پاسخ، مکالمه و تلفظ، شواهدی به پروفایل یادگیری تو اضافه می‌کند و برنامهٔ روزانه، سطح دشواری و مرورها بر اساس همان‌ها تنظیم می‌شوند.
      </p>
    </div>
  );
}
