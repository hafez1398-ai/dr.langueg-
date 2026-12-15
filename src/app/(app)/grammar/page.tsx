'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { SpellCheck, Search, ArrowLeft, CheckCircle2, BookOpen, Lightbulb } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import { PageHeader, ProgressBar, EmptyState } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';

interface Topic {
  id: number; slug: string; titleEn: string; titleFa: string; cefr: string; category: string; summaryFa: string;
  mastery: number; attempts: number; correct: number; status: string;
}
interface ListResponse { items: Topic[]; categories: string[] }

const STATUS_META: Record<string, { label: string; cls: string }> = {
  new: { label: 'یاد نگرفته', cls: 'bg-slate-500/10 text-slate-500' },
  learning: { label: 'در حال یادگیری', cls: 'bg-brand-500/10 text-brand-600 dark:text-brand-300' },
  review: { label: 'نیاز به مرور', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  mastered: { label: 'تسلط یافته', cls: 'bg-accent-500/10 text-accent-600 dark:text-accent-400' },
};

export default function GrammarPage() {
  const [items, setItems] = useState<Topic[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [cefr, setCefr] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (c = cefr, cat = category) => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (c) p.set('cefr', c);
      if (cat) p.set('category', cat);
      const d = await apiGet<ListResponse>(`/api/grammar?${p.toString()}`);
      setItems(d.items);
      setCategories(d.categories);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [cefr, category]);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [cefr, category]);

  const filtered = q.trim()
    ? items.filter((t) => (t.titleFa + ' ' + t.titleEn + ' ' + t.summaryFa).toLowerCase().includes(q.trim().toLowerCase()))
    : items;

  const mastered = items.filter((t) => t.mastery >= 85).length;
  const learning = items.filter((t) => t.attempts > 0 && t.mastery < 85).length;
  const avgMastery = items.length ? Math.round(items.reduce((s, t) => s + t.mastery, 0) / items.length) : 0;

  return (
    <div>
      <PageHeader
        title="سیستم تطبیقی گرامر"
        subtitle="گرامر را کشف کن، نه حفظ! هر موضوع با توضیح فارسی، مقایسه با ساختار فارسی، خطاهای رایج فارسی‌زبان‌ها و تمرین هوشمند"
        icon={<SpellCheck className="h-6 w-6" />}
      />

      {/* Summary */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-brand-600 dark:text-brand-300">{toPersianDigits(avgMastery)}٪</p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">میانگین تسلط</p>
          <ProgressBar value={avgMastery} className="mt-2 h-1.5" />
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-accent-600 dark:text-accent-400">{toPersianDigits(mastered)}</p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">موضوع تسلط‌یافته</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-black text-amber-500">{toPersianDigits(learning)}</p>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">در حال یادگیری</p>
        </div>
      </div>

      <div className="card mb-5 space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pr-10" placeholder="جستجوی موضوع گرامری…" />
        </div>
        <div className="flex flex-wrap gap-2">
          {['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((lv) => (
            <button key={lv || 'all'} onClick={() => setCefr(lv)} className={cn('rounded-full px-3 py-1 text-xs font-bold transition', cefr === lv ? 'bg-brand-600 text-white shadow' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}>
              {lv || 'همه'}
            </button>
          ))}
        </div>
        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setCategory('')} className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold transition', category === '' ? 'bg-violet-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-violet-500/10')}>همهٔ دسته‌ها</button>
            {categories.map((c) => (
              <button key={c} onClick={() => setCategory(c)} className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold transition', category === c ? 'bg-violet-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-violet-500/10')}>{c}</button>
            ))}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<BookOpen className="h-8 w-8" />} title="موضوعی پیدا نشد" description="فیلترها را تغییر بده." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t, i) => {
            const meta = CEFR_META[t.cefr as Cefr];
            const st = STATUS_META[t.status] || STATUS_META.new;
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.3) }}>
                <Link href={`/grammar/${t.slug}`} className="card hover-lift group flex h-full flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="en badge px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: meta?.color || '#4562f0' }}>{t.cefr}</span>
                    <span className={cn('badge text-[10px]', st.cls)}>{t.status === 'mastered' ? <CheckCircle2 className="h-3 w-3" /> : <Lightbulb className="h-3 w-3" />} {st.label}</span>
                  </div>
                  <h3 className="mt-2.5 text-base font-extrabold leading-6">{t.titleFa}</h3>
                  <p className="en-block mt-0.5 text-xs font-semibold text-[var(--fg-muted)]" dir="ltr">{t.titleEn}</p>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-6 text-[var(--fg-muted)]">{t.summaryFa}</p>
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--fg-muted)]">
                      <span>تسلط</span>
                      <span>{toPersianDigits(Math.round(t.mastery))}٪</span>
                    </div>
                    <ProgressBar value={t.mastery} className="h-1.5" color={t.mastery >= 85 ? 'linear-gradient(90deg,#12b98f,#35d2a9)' : t.mastery >= 40 ? 'linear-gradient(90deg,#4562f0,#6787fb)' : 'linear-gradient(90deg,#f59e0b,#fbbf24)'} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px] font-semibold text-[var(--fg-muted)]">
                    <span>{t.category}</span>
                    <span className="inline-flex items-center gap-1 text-brand-600 transition group-hover:gap-2 dark:text-brand-300">شروع تمرین <ArrowLeft className="h-3.5 w-3.5" /></span>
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
