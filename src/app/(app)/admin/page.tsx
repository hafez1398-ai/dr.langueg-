'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Shield, Users, BookOpen, Languages, Bot, TrendingUp, Zap, Activity, GraduationCap, ArrowLeft,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { apiGet } from '@/lib/client-api';
import { PageHeader, StatCard, Spinner, Avatar, ProgressBar } from '@/components/ui';
import { toPersianDigits, shortDateFa } from '@/lib/persian';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';

interface AdminStats {
  totals: {
    users: number; students: number; teachers: number; activeToday: number; lessons: number; completedLessons: number;
    vocabulary: number; wordsLearned: number; conversations: number; conversationsToday: number; tutorMessages: number; activePlans: number; avgScore: number;
  };
  chart: Array<{ day: string; signups: number; active: number; minutes: number }>;
  levelDistribution: Array<{ level: string; c: number }>;
  roleDistribution: Array<{ role: string; c: number }>;
  recentUsers: Array<{ id: number; name: string; email: string; role: string; level: string; plan: string; status: string; xp: number; streak: number; created_at: string }>;
  topLearners: Array<{ id: number; name: string; level: string; xp: number; streak: number; avatar_color: string }>;
  courseProgress: Array<{ id: string; title_fa: string; completed: number }>;
  ai: { provider: string; configured: boolean };
}

const ROLE_FA: Record<string, string> = { student: 'زبان‌آموز', teacher: 'معلم', admin: 'مدیر' };
const PLAN_FA: Record<string, string> = { free: 'رایگان', pro: 'حرفه‌ای', premium: 'ویژه' };
const PIE_COLORS = ['#4562f0', '#12b98f', '#f59e0b', '#8b5cf6'];

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet<AdminStats>('/api/admin/stats').then(setData).catch((e) => setError(e instanceof Error ? e.message : 'خطا در بارگذاری آمار'));
  }, []);

  if (error) return <div className="card p-8 text-center"><p className="text-sm text-rose-500">{error}</p></div>;
  if (!data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const { totals, chart, levelDistribution, roleDistribution, recentUsers, topLearners, courseProgress, ai } = data;
  const chartData = chart.map((c) => ({ ...c, label: shortDateFa(c.day) }));
  const maxCourse = Math.max(1, ...courseProgress.map((c) => c.completed));

  return (
    <div className="space-y-6">
      <PageHeader
        title="پنل مدیریت LINGUA"
        subtitle="نمای کلی سلامت پلتفرم: کاربران، یادگیری، محتوا و هوش مصنوعی"
        icon={<Shield className="h-6 w-6" />}
        actions={<Link href="/admin/analytics" className="btn-ghost"><TrendingUp className="h-4 w-4" /> تحلیل کامل یادگیری</Link>}
      />

      {/* AI status */}
      <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm', ai.configured ? 'border-accent-500/30 bg-accent-500/[.06]' : 'border-brand-500/25 bg-brand-500/[.05]')}>
        <div className="flex items-center gap-3">
          <span className={cn('grid h-10 w-10 place-items-center rounded-xl text-white', ai.configured ? 'bg-accent-500' : 'bg-brand-600')}><Bot className="h-5 w-5" /></span>
          <div>
            <p className="font-bold">{ai.configured ? `ارائه‌دهندهٔ هوش مصنوعی متصل است: ${ai.provider}` : 'موتور آموزشی محلی LINGUA فعال است'}</p>
            <p className="text-[11px] text-[var(--fg-muted)]">{ai.configured ? 'مکالمه و معلم هوشمند از مدل زبانی متصل استفاده می‌کنند.' : 'بدون کلید API هم همهٔ قابلیت‌ها کار می‌کنند؛ برای اتصال مدل زبانی، کلید را در متغیرهای محیطی قرار بده.'}</p>
          </div>
        </div>
        <Link href="/admin/ai" className="btn-soft btn-sm">مدیریت هوش مصنوعی <ArrowLeft className="h-3.5 w-3.5" /></Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5" />} label="کاربران" value={toPersianDigits(totals.users)} hint={`${toPersianDigits(totals.students)} زبان‌آموز · ${toPersianDigits(totals.teachers)} معلم`} color="#4562f0" />
        <StatCard icon={<Activity className="h-5 w-5" />} label="فعال امروز" value={toPersianDigits(totals.activeToday)} hint={`${toPersianDigits(totals.conversationsToday)} مکالمهٔ امروز`} color="#12b98f" delay={50} />
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="درس تکمیل‌شده" value={toPersianDigits(totals.completedLessons)} hint={`از ${toPersianDigits(totals.lessons)} درس · میانگین ${toPersianDigits(Math.round(totals.avgScore))}٪`} color="#8b5cf6" delay={100} />
        <StatCard icon={<Languages className="h-5 w-5" />} label="واژه در جعبهٔ مرور" value={toPersianDigits(totals.wordsLearned)} hint={`از ${toPersianDigits(totals.vocabulary)} واژهٔ بانک`} color="#f59e0b" delay={150} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Activity chart */}
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-1 text-base font-bold">فعالیت ۱۴ روز اخیر</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">کاربران فعال روزانه و دقیقه‌های یادگیری</p>
          <div style={{ width: '100%', height: 230 }}>
            <ResponsiveContainer>
              <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="gActive" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4562f0" stopOpacity={0.35} /><stop offset="100%" stopColor="#4562f0" stopOpacity={0.02} /></linearGradient>
                  <linearGradient id="gMin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#12b98f" stopOpacity={0.3} /><stop offset="100%" stopColor="#12b98f" stopOpacity={0.02} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,130,170,.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} minTickGap={14} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} width={30} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
                <Area type="monotone" dataKey="active" name="کاربر فعال" stroke="#4562f0" strokeWidth={2} fill="url(#gActive)" />
                <Area type="monotone" dataKey="minutes" name="دقیقه یادگیری" stroke="#12b98f" strokeWidth={2} fill="url(#gMin)" />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Level distribution */}
        <section className="card p-5">
          <h2 className="mb-1 text-base font-bold">توزیع سطح زبان‌آموزان</h2>
          <p className="mb-3 text-xs text-[var(--fg-muted)]">بر اساس سطح CEFR</p>
          <div className="space-y-3">
            {levelDistribution.map((l) => {
              const total = Math.max(1, totals.students);
              const meta = CEFR_META[l.level as Cefr];
              return (
                <div key={l.level}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-bold"><span className="en" style={{ color: meta?.color }}>{l.level}</span> <span className="text-[var(--fg-muted)] font-normal">{meta?.fa}</span></span>
                    <span className="text-[var(--fg-muted)]">{toPersianDigits(l.c)} نفر</span>
                  </div>
                  <ProgressBar value={(l.c / total) * 100} className="h-1.5" color={`linear-gradient(90deg, ${meta?.color || '#4562f0'}, ${meta?.color || '#4562f0'}99)`} />
                </div>
              );
            })}
            {levelDistribution.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">داده‌ای نیست.</p> : null}
          </div>

          <div className="mt-5 border-t pt-4">
            <p className="mb-2 text-xs font-bold text-[var(--fg-muted)]">ترکیب نقش‌ها</p>
            <div style={{ width: '100%', height: 130 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={roleDistribution.map((r) => ({ name: ROLE_FA[r.role] || r.role, value: r.c }))} dataKey="value" nameKey="name" innerRadius={30} outerRadius={50} paddingAngle={3} stroke="none">
                    {roleDistribution.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-card)', fontSize: 12, direction: 'rtl' }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent users */}
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold"><Users className="h-4 w-4 text-brand-500" /> آخرین کاربران</h2>
            <Link href="/admin/users" className="text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">مدیریت همهٔ کاربران</Link>
          </div>
          <div className="space-y-2">
            {recentUsers.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-soft)] p-3">
                <div className="flex items-center gap-3">
                  <Avatar name={u.name} size={34} />
                  <div>
                    <p className="text-sm font-bold">{u.name}</p>
                    <p className="en text-[11px] text-[var(--fg-muted)]" dir="ltr">{u.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">{ROLE_FA[u.role] || u.role}</span>
                  <span className="badge bg-[var(--bg-card)] text-[var(--fg-muted)] ring-1 ring-[var(--border)]">{u.level}</span>
                  <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">{PLAN_FA[u.plan] || u.plan}</span>
                  {u.status === 'suspended' ? <span className="badge bg-rose-500/10 text-rose-500">معلق</span> : null}
                </div>
              </div>
            ))}
            {recentUsers.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">کاربری وجود ندارد.</p> : null}
          </div>
        </section>

        {/* Top learners + course progress */}
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Zap className="h-4 w-4 text-amber-500" /> زبان‌آموزان برتر</h2>
            <div className="space-y-2">
              {topLearners.map((u, i) => (
                <div key={u.id} className="flex items-center gap-3 rounded-xl bg-[var(--bg-soft)] p-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-400/20 text-xs font-black text-amber-600 dark:text-amber-300">{toPersianDigits(i + 1)}</span>
                  <Avatar name={u.name} color={u.avatar_color} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold">{u.name}</p>
                    <p className="text-[10px] text-[var(--fg-muted)]">سطح {u.level} · 🔥 {toPersianDigits(u.streak)} روز</p>
                  </div>
                  <span className="text-xs font-black text-brand-600 dark:text-brand-300">{toPersianDigits(u.xp)} XP</span>
                </div>
              ))}
              {topLearners.length === 0 ? <p className="text-xs text-[var(--fg-muted)]">—</p> : null}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><GraduationCap className="h-4 w-4 text-accent-500" /> تکمیل درس‌ها به تفکیک دوره</h2>
            <div className="space-y-3">
              {courseProgress.map((c) => (
                <div key={c.id}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-bold">{c.title_fa}</span>
                    <span className="text-[var(--fg-muted)]">{toPersianDigits(c.completed)}</span>
                  </div>
                  <ProgressBar value={(c.completed / maxCourse) * 100} className="h-1.5" color="linear-gradient(90deg,#12b98f,#4562f0)" />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { href: '/admin/users', label: 'کاربران', icon: Users, color: '#4562f0' },
          { href: '/admin/content', label: 'مدیریت محتوا', icon: BookOpen, color: '#12b98f' },
          { href: '/admin/analytics', label: 'تحلیل یادگیری', icon: TrendingUp, color: '#8b5cf6' },
          { href: '/admin/ai', label: 'هوش مصنوعی', icon: Bot, color: '#ec4899' },
          { href: '/admin/classes', label: 'کلاس‌ها و طرح‌ها', icon: GraduationCap, color: '#f59e0b' },
          { href: '/admin/settings', label: 'تنظیمات', icon: Shield, color: '#0ea5e9' },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.href} href={q.href} className="card hover-lift flex flex-col items-center gap-2 p-4 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${q.color}1a`, color: q.color }}><Icon className="h-5 w-5" /></span>
              <span className="text-xs font-bold">{q.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
