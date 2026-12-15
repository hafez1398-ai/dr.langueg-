'use client';

import { useEffect, useState } from 'react';
import {
  BarChart3, TrendingUp, Users, Clock, AlertTriangle, MessagesSquare, Languages, Target, Activity,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, PieChart, Pie, Cell, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';
import { apiGet } from '@/lib/client-api';
import { PageHeader, Spinner, StatCard, ProgressBar } from '@/components/ui';
import { toPersianDigits, shortDateFa } from '@/lib/persian';
import { CEFR_META, SKILL_META, type Cefr } from '@/lib/utils';
import { scoreColor } from '@/lib/client-utils';

interface AnalyticsData {
  days: number;
  chart: Array<{ day: string; items: number; users: number; minutes: number; xp: number }>;
  skillAvg: Array<{ skill: string; avg_score: number }>;
  kindSplit: Array<{ kind: string; items: number; minutes: number; xp: number }>;
  completion: Array<{ status: string; c: number }>;
  answerAccuracy: Array<{ skill: string; total: number; correct: number; accuracy: number }>;
  topErrors: Array<{ code: string; titleFa: string; total: number }>;
  conversationScores: Array<{ scenarioId: string; sessions: number; avgScore: number }>;
  vocabRetention: { total: number; mastered: number; rate: number };
  placementDist: Array<{ level: string; count: number }>;
  since: string;
}

const KIND_FA: Record<string, string> = {
  lesson: 'درس', vocab: 'واژگان', review: 'مرور', conversation: 'مکالمه', pronunciation: 'تلفظ', story: 'داستان', quiz: 'تمرین', placement: 'تعیین سطح', tutor: 'معلم هوشمند', grammar: 'گرامر', goal: 'هدف',
};
const PIE_COLORS = ['#4562f0', '#12b98f', '#f59e0b', '#8b5cf6', '#ec4899', '#0ea5e9', '#ef4444', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiGet<AnalyticsData>(`/api/admin/analytics?days=${days}`).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [days]);

  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  if (!data) return <div className="card p-8 text-center text-sm text-[var(--fg-muted)]">داده‌ای در دسترس نیست.</div>;

  const chart = data.chart.map((c) => ({ ...c, label: shortDateFa(c.day) }));
  const totalItems = data.chart.reduce((s, c) => s + c.items, 0);
  const totalMinutes = data.chart.reduce((s, c) => s + c.minutes, 0);
  const avgUsers = data.chart.length ? Math.round(data.chart.reduce((s, c) => s + c.users, 0) / data.chart.length) : 0;
  const kindData = data.kindSplit.map((k) => ({ name: KIND_FA[k.kind] || k.kind, value: k.minutes || k.items, items: k.items, xp: k.xp }));
  const radarData = data.skillAvg.filter((s) => SKILL_META[s.skill]).map((s) => ({ skill: SKILL_META[s.skill].fa, score: Math.round(s.avg_score) }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="تحلیل یادگیری پلتفرم"
        subtitle="روند فعالیت، تسلط مهارتی، دقت پاسخ‌ها، خطاهای پرتکرار فارسی‌زبان‌ها و نگهداشت واژگان در سطح کل سیستم"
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Activity className="h-5 w-5" />} label="فعالیت‌های ثبت‌شده" value={toPersianDigits(totalItems)} hint={`در ${toPersianDigits(days)} روز اخیر`} color="#4562f0" />
        <StatCard icon={<Clock className="h-5 w-5" />} label="مجموع دقیقه‌های یادگیری" value={toPersianDigits(totalMinutes.toLocaleString('en-US'))} hint={totalItems ? `میانگین ${toPersianDigits(Math.round(totalMinutes / Math.max(1, totalItems)))} دقیقه هر فعالیت` : ''} color="#12b98f" delay={50} />
        <StatCard icon={<Users className="h-5 w-5" />} label="میانگین کاربران فعال روزانه" value={toPersianDigits(avgUsers)} hint="بر اساس activity_log" color="#8b5cf6" delay={100} />
        <StatCard icon={<Languages className="h-5 w-5" />} label="نرخ تسلط واژگان" value={`${toPersianDigits(data.vocabRetention.rate)}٪`} hint={`${toPersianDigits(data.vocabRetention.mastered)} از ${toPersianDigits(data.vocabRetention.total)} کارت`} color="#f59e0b" delay={150} />
      </div>

      <section className="card p-5">
        <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><TrendingUp className="h-4 w-4 text-brand-500" /> روند فعالیت روزانه</h2>
        <p className="mb-3 text-xs text-[var(--fg-muted)]">کاربران فعال، فعالیت‌ها و دقیقه‌های یادگیری</p>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <AreaChart data={chart} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="a1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4562f0" stopOpacity={0.35} /><stop offset="100%" stopColor="#4562f0" stopOpacity={0.02} /></linearGradient>
                <linearGradient id="a2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#12b98f" stopOpacity={0.3} /><stop offset="100%" stopColor="#12b98f" stopOpacity={0.02} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,130,170,.18)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} minTickGap={18} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} width={30} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
              <Area type="monotone" dataKey="users" name="کاربر فعال" stroke="#4562f0" strokeWidth={2} fill="url(#a1)" />
              <Area type="monotone" dataKey="minutes" name="دقیقه یادگیری" stroke="#12b98f" strokeWidth={2} fill="url(#a2)" />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold"><Target className="h-4 w-4 text-accent-500" /> میانگین تسلط مهارت‌ها در کل پلتفرم</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">میانگین امتیاز مهارتی همهٔ زبان‌آموزان</p>
          {radarData.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <RadarChart data={radarData} outerRadius="70%">
                  <PolarGrid stroke="rgba(120,130,170,.25)" />
                  <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar dataKey="score" stroke="#4562f0" fill="#4562f0" fillOpacity={0.28} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="py-10 text-center text-xs text-[var(--fg-muted)]">داده‌ای موجود نیست.</p>}
        </section>

        <section className="card p-5">
          <h2 className="mb-1 text-base font-bold">سهم انواع فعالیت</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">بر اساس زمان صرف‌شده در {toPersianDigits(days)} روز اخیر</p>
          {kindData.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={kindData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3} stroke="none">
                    {kindData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="py-10 text-center text-xs text-[var(--fg-muted)]">داده‌ای موجود نیست.</p>}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Target className="h-4 w-4 text-brand-500" /> دقت پاسخ‌ها به تفکیک مهارت</h2>
          {data.answerAccuracy.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز سؤالی پاسخ داده نشده.</p> : (
            <div className="space-y-3.5">
              {data.answerAccuracy.map((a) => {
                const meta = SKILL_META[a.skill] || { fa: a.skill, color: '#4562f0' };
                return (
                  <div key={a.skill}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold">{meta.fa}</span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(a.correct)}/{toPersianDigits(a.total)} · <b style={{ color: scoreColor(a.accuracy) }}>{toPersianDigits(a.accuracy)}٪</b></span>
                    </div>
                    <ProgressBar value={a.accuracy} color={`linear-gradient(90deg, ${meta.color}, ${meta.color}aa)`} />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><AlertTriangle className="h-4 w-4 text-amber-500" /> خطاهای پرتکرار فارسی‌زبان‌ها</h2>
          {data.topErrors.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز خطایی ثبت نشده.</p> : (
            <div className="space-y-2">
              {data.topErrors.map((e, i) => (
                <div key={e.code} className="flex items-center gap-3 rounded-xl bg-[var(--bg-soft)] p-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-500/15 text-[11px] font-black text-amber-600 dark:text-amber-400">{toPersianDigits(i + 1)}</span>
                  <p className="flex-1 truncate text-xs font-bold">{e.titleFa}</p>
                  <span className="badge bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400">{toPersianDigits(e.total)} بار</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><MessagesSquare className="h-4 w-4 text-accent-500" /> میانگین نمرهٔ مکالمه به تفکیک سناریو</h2>
          {data.conversationScores.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز مکالمه‌ای کامل نشده.</p> : (
            <div style={{ width: '100%', height: 230 }}>
              <ResponsiveContainer>
                <BarChart data={data.conversationScores.slice(0, 7).map((c) => ({ name: c.scenarioId.replace(/-/g, ' '), score: c.avgScore }))} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,130,170,.18)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 9, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} formatter={(v: unknown) => [`${toPersianDigits(Math.round(Number(v)))}٪`, 'میانگین نمره']} />
                  <Bar dataKey="score" fill="#12b98f" radius={[0, 6, 6, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-base font-bold">توزیع سطح تعیین‌شده (Placement)</h2>
          {data.placementDist.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">هنوز آزمون تعیین سطحی ثبت نشده.</p> : (
            <div className="space-y-3">
              {data.placementDist.map((p) => {
                const max = Math.max(1, ...data.placementDist.map((x) => x.count));
                const meta = CEFR_META[p.level as Cefr];
                return (
                  <div key={p.level}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-bold"><span className="en" style={{ color: meta?.color }}>{p.level}</span> <span className="font-normal text-[var(--fg-muted)]">{meta?.fa}</span></span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(p.count)} نفر</span>
                    </div>
                    <ProgressBar value={(p.count / max) * 100} className="h-1.5" color={`linear-gradient(90deg, ${meta?.color || '#4562f0'}, ${meta?.color || '#4562f0'}99)`} />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-base font-bold">وضعیت تکمیل درس‌ها</h2>
          {data.completion.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">داده‌ای نیست.</p> : (
            <div className="space-y-3">
              {data.completion.map((c) => {
                const total = Math.max(1, data.completion.reduce((s, x) => s + x.c, 0));
                return (
                  <div key={c.status}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-bold">{c.status === 'completed' ? 'تکمیل‌شده' : c.status === 'in_progress' ? 'در حال انجام' : c.status}</span>
                      <span className="text-[var(--fg-muted)]">{toPersianDigits(c.c)} ({toPersianDigits(Math.round((c.c / total) * 100))}٪)</span>
                    </div>
                    <ProgressBar value={(c.c / total) * 100} className="h-1.5" color={c.status === 'completed' ? 'linear-gradient(90deg,#12b98f,#35d2a9)' : 'linear-gradient(90deg,#4562f0,#6787fb)'} />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
