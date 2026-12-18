'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Search, Plus, Check, Languages, RotateCcw, ChevronLeft, ChevronRight, Filter, BookOpen, Sparkles, Clock } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Modal, EmptyState, Spinner, ProgressRing } from '@/components/ui';
import { PictureCard } from '@/components/picture-card';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';

interface VocabItem {
  id: number; word: string; ipa: string; meaningFa: string; definitionEn: string; partOfSpeech: string;
  exampleEn: string; exampleFa: string; level: string; category: string; imageKey: string;
  synonyms: string[]; antonyms: string[]; family: string[]; status: string | null; dueAt: string | null; correctCount: number; wrongCount: number;
}
interface VocabResponse { items: VocabItem[]; total: number; page: number; pageSize: number; pages: number; categories: string[] }

const STATUS_LABEL: Record<string, string> = { learning: 'در حال یادگیری', review: 'در حال مرور', mastered: 'تسلط یافته' };
const STATUS_COLOR: Record<string, string> = { learning: 'bg-brand-500/10 text-brand-600 dark:text-brand-300', review: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', mastered: 'bg-accent-500/10 text-accent-600 dark:text-accent-400' };

export default function VocabularyPage() {
  const { success, error: toastError, info } = useToast();
  const { speakMeaning } = usePersianVoice();
  const [items, setItems] = useState<VocabItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<VocabItem | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [dueCount, setDueCount] = useState(0);
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (opts: { page?: number; q?: string; level?: string; category?: string; status?: string; mine?: boolean } = {}) => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      const pg = opts.page ?? page;
      p.set('page', String(pg));
      p.set('pageSize', '24');
      const qq = opts.q ?? q;
      const lv = opts.level ?? level;
      const cat = opts.category ?? category;
      const st = opts.status ?? status;
      const mn = opts.mine ?? mine;
      if (qq.trim()) p.set('q', qq.trim());
      if (lv) p.set('level', lv);
      if (cat) p.set('category', cat);
      if (st) p.set('status', st);
      if (mn) p.set('mine', '1');
      const d = await apiGet<VocabResponse>(`/api/vocabulary?${p.toString()}`);
      setItems(d.items);
      setTotal(d.total);
      setPages(d.pages || 1);
      setCategories(d.categories || []);
      const mineSet = new Set<number>();
      d.items.forEach((it) => { if (it.status) mineSet.add(it.id); });
      setAddedIds((prev) => new Set([...prev, ...mineSet]));
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [page, q, level, category, status, mine, toastError]);

  useEffect(() => { load({ page: 1 }); setPage(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [level, category, status, mine]);

  useEffect(() => {
    apiGet<{ totalDue: number }>('/api/vocabulary/review?limit=1').then((d) => setDueCount(d.totalDue)).catch(() => {});
  }, []);

  const onSearch = (v: string) => {
    setQ(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setPage(1); load({ page: 1, q: v }); }, 350);
  };

  const addToReview = async (item: VocabItem) => {
    setAddingId(item.id);
    try {
      const res = await apiPost<{ added: boolean; alreadyExists?: boolean }>('/api/vocabulary/add', { vocabId: item.id });
      setAddedIds((prev) => new Set(prev).add(item.id));
      if (res.alreadyExists) info('از قبل در جعبهٔ مرور بود', `«${item.word}» دوباره برای امروز در دسترس است.`);
      else success('به جعبهٔ مرور اضافه شد', `«${item.word}» را با تکرار فاصله‌دار به خاطر می‌سپاری.`);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="بانک واژگان"
        subtitle={`${toPersianDigits(total)} واژه با معنی فارسی، تلفظ IPA، مثال و تصویر — واژه‌ها را به جعبهٔ مرور هوشمند اضافه کن`}
        icon={<Languages className="h-6 w-6" />}
        actions={
          <Link href="/vocabulary/review" className="btn-primary relative">
            <RotateCcw className="h-4 w-4" /> مرور هوشمند
            {dueCount > 0 ? <span className="absolute -left-2 -top-2 grid h-6 min-w-[24px] place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white ring-2 ring-[var(--bg)]">{toPersianDigits(dueCount)}</span> : null}
          </Link>
        }
      />

      {/* Filters */}
      <div className="card mb-5 space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
            <input value={q} onChange={(e) => onSearch(e.target.value)} className="input pr-10" placeholder="جستجوی واژه انگلیسی یا معنی فارسی…" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input sm:w-44">
            <option value="">همهٔ دسته‌ها</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--fg-muted)]"><Filter className="h-3.5 w-3.5" /> سطح:</span>
          {['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((lv) => (
            <button
              key={lv || 'all'}
              onClick={() => setLevel(lv)}
              className={cn('rounded-full px-3 py-1 text-xs font-bold transition', level === lv ? 'bg-brand-600 text-white shadow' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}
            >
              {lv || 'همه'}
            </button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-[var(--border)] sm:block" />
          <button
            onClick={() => { setMine(!mine); setStatus(''); }}
            className={cn('rounded-full px-3 py-1 text-xs font-bold transition', mine ? 'bg-accent-500 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-accent-500/10')}
          >
            فقط جعبهٔ من
          </button>
          {mine ? ['', 'learning', 'review', 'mastered'].map((st) => (
            <button
              key={st || 'all'}
              onClick={() => setStatus(st)}
              className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold transition', status === st ? 'bg-brand-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}
            >
              {st ? STATUS_LABEL[st] : 'همه'}
            </button>
          )) : null}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => <div key={i} className="skeleton h-44 rounded-2xl" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" />}
          title="واژه‌ای پیدا نشد"
          description="فیلترها را تغییر بده یا عبارت دیگری جستجو کن."
          action={<button onClick={() => { setQ(''); setLevel(''); setCategory(''); setMine(false); setStatus(''); setPage(1); load({ page: 1, q: '', level: '', category: '', mine: false, status: '' }); }} className="btn-soft">حذف فیلترها</button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((v) => {
            const meta = CEFR_META[v.level as Cefr];
            const added = addedIds.has(v.id) || !!v.status;
            return (
              <div key={v.id} className="card hover-lift group flex flex-col p-4">
                <div className="flex items-start gap-3">
                  <PictureCard imageKey={v.imageKey} size="sm" label={v.word} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="en truncate text-lg font-black" dir="ltr">{v.word}</p>
                        <p className="en text-xs text-[var(--fg-muted)]" dir="ltr">/{v.ipa}/</p>
                      </div>
                      <SpeakButton text={v.word} size="sm" rate={0.85} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-brand-600 dark:text-brand-300">{v.meaningFa}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="en badge px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: meta?.color || '#4562f0' }}>{v.level}</span>
                      <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{v.partOfSpeech}</span>
                      {v.status ? <span className={cn('badge text-[10px]', STATUS_COLOR[v.status] || '')}>{STATUS_LABEL[v.status]}</span> : null}
                    </div>
                  </div>
                </div>
                <p className="en-block mt-3 line-clamp-2 text-xs leading-5 text-[var(--fg-muted)]" dir="ltr">{v.exampleEn}</p>
                <div className="mt-3 flex items-center gap-2 pt-1">
                  <button onClick={() => { setDetail(v); speakMeaning(v.meaningFa); }} className="btn-soft btn-sm flex-1">جزئیات</button>
                  {added ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-accent-500/10 px-3 py-1.5 text-xs font-bold text-accent-600 dark:text-accent-400"><Check className="h-3.5 w-3.5" /> در جعبهٔ مرور</span>
                  ) : (
                    <button onClick={() => addToReview(v)} disabled={addingId === v.id} className="btn-primary btn-sm flex-1">
                      {addingId === v.id ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} افزودن به مرور
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button onClick={() => { const p = Math.max(1, page - 1); setPage(p); load({ page: p }); }} disabled={page <= 1} className="btn-ghost btn-sm"><ChevronRight className="h-4 w-4" /> قبلی</button>
          <span className="px-3 text-xs font-bold text-[var(--fg-muted)]">صفحهٔ {toPersianDigits(page)} از {toPersianDigits(pages)}</span>
          <button onClick={() => { const p = Math.min(pages, page + 1); setPage(p); load({ page: p }); }} disabled={page >= pages} className="btn-ghost btn-sm">بعدی <ChevronLeft className="h-4 w-4" /></button>
        </div>
      ) : null}

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="جزئیات واژه" size="lg">
        {detail ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--bg-soft)] p-5 sm:flex-row sm:items-center">
              <PictureCard imageKey={detail.imageKey} size="lg" label={detail.word} />
              <div className="flex-1 text-center sm:text-right">
                <div className="flex items-center justify-center gap-2 sm:justify-start">
                  <h3 className="en text-2xl font-black" dir="ltr">{detail.word}</h3>
                  <SpeakButton text={detail.word} size="sm" variant="solid" rate={0.85} />
                </div>
                <p className="en text-sm text-[var(--fg-muted)]" dir="ltr">/{detail.ipa}/ · {detail.partOfSpeech}</p>
                <p className="mt-1 flex items-center justify-center gap-2 text-base font-bold text-brand-600 sm:justify-start dark:text-brand-300">
                  {detail.meaningFa}
                  <SpeakMeaningButton meaningFa={detail.meaningFa} size="sm" />
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                  <span className="en badge text-[10px] font-bold text-white" style={{ background: CEFR_META[detail.level as Cefr]?.color }}>{detail.level}</span>
                  <span className="badge bg-[var(--bg-card)] text-[10px] text-[var(--fg-muted)] ring-1 ring-[var(--border)]">{detail.category}</span>
                  {detail.status ? <span className={cn('badge text-[10px]', STATUS_COLOR[detail.status])}>{STATUS_LABEL[detail.status]}</span> : null}
                </div>
              </div>
            </div>

            <div className="card-soft p-4">
              <p className="mb-1 text-[11px] font-bold text-[var(--fg-muted)]">تعریف انگلیسی</p>
              <p className="en-block text-sm leading-6" dir="ltr">{detail.definitionEn}</p>
            </div>

            <div className="card-soft p-4">
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[11px] font-bold text-[var(--fg-muted)]">مثال</p>
                <SpeakButton text={detail.exampleEn} size="sm" />
              </div>
              <p className="en-block text-sm font-semibold leading-6" dir="ltr">{detail.exampleEn}</p>
              <p className="mt-1 text-xs leading-6 text-[var(--fg-muted)]">{detail.exampleFa}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <WordChips title="مترادف‌ها" words={detail.synonyms} color="text-accent-600 dark:text-accent-400" />
              <WordChips title="متضادها" words={detail.antonyms} color="text-rose-500" />
              <WordChips title="خانوادهٔ واژه" words={detail.family} color="text-brand-600 dark:text-brand-300" />
            </div>

            {detail.status ? (
              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs">
                <span className="text-[var(--fg-muted)]"><Clock className="ml-1 inline h-3.5 w-3.5" /> مرور بعدی: {detail.dueAt ? timeAgoFa(detail.dueAt) : '—'}</span>
                <span className="font-bold text-accent-600 dark:text-accent-400">✓ {toPersianDigits(detail.correctCount)} درست · ✕ {toPersianDigits(detail.wrongCount)} غلط</span>
              </div>
            ) : (
              <button onClick={() => { addToReview(detail); }} className="btn-primary w-full"><Plus className="h-4 w-4" /> افزودن به جعبهٔ مرور هوشمند</button>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function WordChips({ title, words, color }: { title: string; words: string[]; color: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="mb-1.5 text-[11px] font-bold text-[var(--fg-muted)]">{title}</p>
      {words.length ? (
        <div className="flex flex-wrap gap-1">
          {words.map((w) => <span key={w} className={cn('en rounded-lg bg-[var(--bg-soft)] px-2 py-0.5 text-[11px] font-semibold', color)} dir="ltr">{w}</span>)}
        </div>
      ) : <span className="text-[11px] text-[var(--fg-subtle)]">—</span>}
    </div>
  );
}
