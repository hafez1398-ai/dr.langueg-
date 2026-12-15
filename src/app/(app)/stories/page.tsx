'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BookText, Clock, Zap, CheckCircle2, PlayCircle, Trophy } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import { PageHeader, ProgressBar, EmptyState } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { CEFR_META, type Cefr } from '@/lib/utils';
import { dailyPlanIcon } from '@/lib/client-utils';

interface StoryItem {
  id: string; titleEn: string; titleFa: string; level: string; summaryFa: string; coverKey: string;
  xp: number; estimatedMinutes: number; status: string; quizScore: number;
}

const COVERS: Record<string, { emoji: string; grad: string }> = {
  cat: { emoji: '🐱', grad: 'from-amber-400 to-orange-500' },
  hospital: { emoji: '🏥', grad: 'from-sky-400 to-blue-600' },
  interview: { emoji: '💼', grad: 'from-violet-500 to-purple-700' },
  climate: { emoji: '🌍', grad: 'from-emerald-400 to-teal-600' },
  library: { emoji: '📚', grad: 'from-rose-400 to-pink-600' },
};

export default function StoriesPage() {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<{ stories: StoryItem[] }>('/api/stories').then((d) => setStories(d.stories)).catch(() => setStories([])).finally(() => setLoading(false));
  }, []);

  const completed = stories.filter((s) => s.status === 'completed').length;
  const totalXp = stories.reduce((s, x) => s + x.xp, 0);

  return (
    <div>
      <PageHeader
        title="داستان‌های تعاملی"
        subtitle="داستان‌های سطح‌بندی‌شده از A1 تا C1 — با متن و صدای انگلیسی، ترجمهٔ فارسی اختیاری، واژه‌های کلیدی و سؤالات درک مطلب"
        icon={<BookText className="h-6 w-6" />}
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-brand-600 dark:text-brand-300">{toPersianDigits(completed)}<span className="text-sm text-[var(--fg-muted)]">/{toPersianDigits(stories.length)}</span></p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">داستان کامل‌شده</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-amber-500">{toPersianDigits(totalXp)}</p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">XP قابل کسب</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-accent-600 dark:text-accent-400">
            {stories.filter((s) => s.quizScore > 0).length ? toPersianDigits(Math.round(stories.filter((s) => s.quizScore > 0).reduce((a, s) => a + s.quizScore, 0) / stories.filter((s) => s.quizScore > 0).length)) : '—'}٪
          </p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">میانگین درک مطلب</p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-72 rounded-2xl" />)}
        </div>
      ) : stories.length === 0 ? (
        <EmptyState icon={<BookText className="h-8 w-8" />} title="داستانی موجود نیست" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((s, i) => {
            const cover = COVERS[s.coverKey] || { emoji: '📖', grad: 'from-brand-500 to-accent-500' };
            const meta = CEFR_META[s.level as Cefr];
            const done = s.status === 'completed';
            return (
              <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link href={`/stories/${s.id}`} className="card hover-lift group flex h-full flex-col overflow-hidden">
                  <div className={`relative grid h-36 place-items-center bg-gradient-to-br ${cover.grad} text-7xl`}>
                    <span className="drop-shadow-lg transition-transform duration-300 group-hover:scale-110">{cover.emoji}</span>
                    <span className="en absolute right-3 top-3 badge px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: 'rgba(0,0,0,.28)' }}>{s.level}</span>
                    {done ? <span className="absolute left-3 top-3 badge bg-white/90 text-[10px] font-bold text-accent-600"><CheckCircle2 className="h-3 w-3" /> خوانده شد</span> : null}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-base font-extrabold">{s.titleFa}</h3>
                    <p className="en text-xs font-semibold text-[var(--fg-muted)]" dir="ltr">{s.titleEn}</p>
                    <p className="mt-2 line-clamp-2 flex-1 text-xs leading-6 text-[var(--fg-muted)]">{s.summaryFa}</p>
                    {done && s.quizScore > 0 ? (
                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--fg-muted)]">
                          <span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3 text-amber-500" /> نمرهٔ درک مطلب</span>
                          <span>{toPersianDigits(Math.round(s.quizScore))}٪</span>
                        </div>
                        <ProgressBar value={s.quizScore} className="h-1.5" />
                      </div>
                    ) : null}
                    <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px] font-semibold text-[var(--fg-muted)]">
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {toPersianDigits(s.estimatedMinutes)} دقیقه</span>
                        <span className="inline-flex items-center gap-1 text-amber-500"><Zap className="h-3 w-3" /> {toPersianDigits(s.xp)} XP</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-brand-600 transition group-hover:gap-2 dark:text-brand-300"><PlayCircle className="h-3.5 w-3.5" /> {done ? 'خواندن دوباره' : 'شروع'}</span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
