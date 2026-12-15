'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AudioLines, Mic, Square, Volume2, Check, XCircle, RotateCcw, ChevronLeft, ChevronRight, Lightbulb, Trophy, Sparkles, Target, Info,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, ProgressBar, ProgressRing, Spinner, EmptyState } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';
import { speak, stopSpeaking, createRecognizer, recognitionSupported, speechErrorMessage } from '@/lib/speech';
import { scoreColor, scoreLabelFa } from '@/lib/client-utils';

interface PronItem {
  id: string; sound: string; category: string; word: string; ipa: string; sentenceEn: string; sentenceFa: string;
  tipFa: string; level: string; contrastWord?: string; contrastIpa?: string; bestScore: number; attempts: number;
}
interface Guide { sound: string; labelFa: string; tipFa: string }
interface PronResponse { items: PronItem[]; categories: string[]; guides: Guide[] }
interface AttemptResult {
  score: { score: number; exactMatch: boolean; issuesFa: string[]; matchedWords: number; totalWords: number; feedbackFa: string };
  transcript: string; target: string;
  activity: { xpAwarded: number; totalXp: number; streak: number } | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  consonant: 'صامت‌ها', vowel: 'مصوت‌ها', stress: 'تکیهٔ واژه', ending: 'پایانه‌ها (-ed/-s)', cluster: 'خوشه‌ها و حروف خاموش', rhythm: 'ریتم و پیوستگی',
};
const CATEGORY_ICON: Record<string, string> = { consonant: '🔤', vowel: '🎵', stress: '📌', ending: '🔚', cluster: '🧩', rhythm: '〰️' };

type Stage = 'guide' | 'practice';

export default function PronunciationLabPage() {
  const { success, error: toastError } = useToast();
  const [items, setItems] = useState<PronItem[]>([]);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<Stage>('guide');
  const [activeCategory, setActiveCategory] = useState('');
  const [itemIndex, setItemIndex] = useState(0);
  const [itemOrder, setItemOrder] = useState<PronItem[]>([]);
  const [targetMode, setTargetMode] = useState<'word' | 'sentence'>('word');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastXp, setLastXp] = useState<string | null>(null);
  const recRef = useRef<ReturnType<typeof createRecognizer>>(null);
  const supported = typeof window !== 'undefined' && recognitionSupported();

  const load = useCallback(async () => {
    try {
      const d = await apiGet<PronResponse>('/api/pronunciation');
      setItems(d.items);
      setGuides(d.guides);
      setCategories(d.categories);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const startCategory = (cat: string) => {
    const list = cat ? items.filter((i) => i.category === cat) : items;
    if (!list.length) return;
    setActiveCategory(cat);
    setItemOrder(list);
    setItemIndex(0);
    setResult(null);
    setTranscript('');
    setTargetMode('word');
    setStage('practice');
  };

  const item = itemOrder[itemIndex];

  useEffect(() => {
    if (stage === 'practice' && item) {
      setResult(null);
      setTranscript('');
      setErr('');
      const t = setTimeout(() => speak(item.word, { rate: 0.8 }), 350);
      return () => { clearTimeout(t); stopSpeaking(); };
    }
  }, [stage, item]);

  useEffect(() => () => { stopSpeaking(); recRef.current?.abort(); }, []);

  const targetText = item ? (targetMode === 'word' ? item.word : item.sentenceEn) : '';

  const toggleMic = () => {
    if (!item) return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!supported) {
      setErr('مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند. Chrome یا Edge استفاده کن.');
      return;
    }
    stopSpeaking();
    setErr('');
    setResult(null);
    setTranscript('');
    setInterim('');
    const rec = createRecognizer({
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        setInterim('');
        setListening(false);
        if (t.trim()) submitAttempt(t.trim());
        else setErr('صدایی شنیده نشد. دوباره تلاش کن و واضح‌تر صحبت کن.');
      },
      onError: (code) => {
        setErr(speechErrorMessage(code));
        setListening(false);
        setInterim('');
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const submitAttempt = async (text: string) => {
    if (!item || submitting) return;
    setSubmitting(true);
    setTranscript(text);
    try {
      const res = await apiPost<AttemptResult>('/api/pronunciation/attempt', { itemId: item.id, transcript: text, target: targetMode });
      setResult(res);
      if (res.score.score >= 70) {
        setItemOrder((prev) => prev.map((it) => (it.id === item.id ? { ...it, bestScore: Math.max(it.bestScore, res.score.score), attempts: it.attempts + 1 } : it)));
        if (res.activity?.xpAwarded) {
          setLastXp(`+${toPersianDigits(res.activity.xpAwarded)} XP`);
          setTimeout(() => setLastXp(null), 1300);
        }
      }
    } catch (e) {
      toastError('خطا در ثبت تلفظ', e instanceof Error ? e.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  const nextItem = () => {
    stopSpeaking();
    if (itemIndex < itemOrder.length - 1) setItemIndex((i) => i + 1);
    else setItemIndex(0);
  };

  if (loading) {
    return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  }

  // ───────── Guide stage ─────────
  if (stage === 'guide') {
    const practiced = items.filter((i) => i.attempts > 0);
    const avgBest = practiced.length ? Math.round(practiced.reduce((s, i) => s + i.bestScore, 0) / practiced.length) : 0;
    for (const g of guides) {
      void g;
    }
    return (
      <div>
        <PageHeader
          title="آزمایشگاه تلفظ"
          subtitle="صداهایی که برای فارسی‌زبان‌ها سخت است: th، تفاوت w/v، مصوت‌های کوتاه و بلند، تکیهٔ واژه، پایانه‌های -ed/-s و ریتم جمله — با بازخورد صوتی و تصویری"
          icon={<AudioLines className="h-6 w-6" />}
        />

        {/* Status strip */}
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="card flex items-center gap-4 p-4">
            <ProgressRing value={avgBest} size={64} stroke={7} color={scoreColor(avgBest)}>
              <span className="text-sm font-black">{toPersianDigits(avgBest)}٪</span>
            </ProgressRing>
            <div>
              <p className="text-sm font-bold">میانگین بهترین تلفظ تو</p>
              <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{toPersianDigits(practiced.length)} از {toPersianDigits(items.length)} تمرین انجام شده</p>
            </div>
          </div>
          <div className="card flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-500/10 text-accent-500"><Target className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-bold">۳۴ تمرین هدفمند</p>
              <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">طراحی‌شده بر اساس خطاهای رایج فارسی‌زبان‌ها</p>
            </div>
          </div>
          <div className="card flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500/10 text-brand-500"><Mic className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-bold">{supported ? 'میکروفون آماده است' : 'تشخیص گفتار پشتیبانی نمی‌شود'}</p>
              <p className="mt-0.5 text-[11px] leading-5 text-[var(--fg-muted)]">{supported ? 'گوش بده، تکرار کن، بازخورد دقیق بگیر' : 'برای تمرین گفتاری از Chrome یا Edge استفاده کن'}</p>
            </div>
          </div>
        </div>

        {/* Guide cards */}
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Lightbulb className="h-5 w-5 text-amber-500" /> راهنمای صداهای کلیدی</h2>
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((g) => (
            <div key={g.sound} className="card-soft p-4">
              <p className="en text-lg font-black text-brand-600 dark:text-brand-300" dir="ltr">{g.sound}</p>
              <p className="mt-1 text-sm font-bold">{g.labelFa}</p>
              <p className="mt-1.5 text-xs leading-6 text-[var(--fg-muted)]">{g.tipFa}</p>
            </div>
          ))}
        </div>

        {/* Categories */}
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Sparkles className="h-5 w-5 text-brand-500" /> شروع تمرین بر اساس گروه</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button onClick={() => startCategory('')} className="card hover-lift flex items-center gap-3 border-brand-500/40 p-4 text-right">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-white"><Trophy className="h-6 w-6" /></span>
            <div>
              <p className="text-sm font-bold">تمرین همهٔ صداها</p>
              <p className="text-[11px] text-[var(--fg-muted)]">{toPersianDigits(items.length)} تمرین · چرخه‌ای</p>
            </div>
          </button>
          {categories.map((cat) => {
            const list = items.filter((i) => i.category === cat);
            const done = list.filter((i) => i.attempts > 0).length;
            const best = list.length ? Math.round(list.reduce((s, i) => s + i.bestScore, 0) / list.length) : 0;
            return (
              <button key={cat} onClick={() => startCategory(cat)} className="card hover-lift p-4 text-right">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--bg-soft)] text-2xl">{CATEGORY_ICON[cat] || '🔊'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{CATEGORY_LABEL[cat] || cat}</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">{toPersianDigits(done)} از {toPersianDigits(list.length)} تمرین · بهترین میانگین: {toPersianDigits(best)}٪</p>
                  </div>
                </div>
                <ProgressBar value={list.length ? (done / list.length) * 100 : 0} className="mt-3 h-1.5" />
              </button>
            );
          })}
        </div>

        {/* Words already practiced */}
        {practiced.length ? (
          <>
            <h2 className="mb-3 mt-6 flex items-center gap-2 text-base font-bold"><AudioLines className="h-5 w-5 text-accent-500" /> تمرین‌های اخیر تو</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {practiced.slice(0, 9).map((p) => (
                <button key={p.id} onClick={() => { setItemOrder(practiced); setItemIndex(practiced.findIndex((x) => x.id === p.id)); setResult(null); setStage('practice'); }} className="card-soft flex items-center justify-between gap-2 p-3 text-right hover:border-brand-300">
                  <div className="min-w-0">
                    <p className="en truncate text-sm font-bold" dir="ltr">{p.word}</p>
                    <p className="en truncate text-[11px] text-[var(--fg-muted)]" dir="ltr">/{p.ipa}/</p>
                  </div>
                  <span className="text-sm font-black" style={{ color: scoreColor(p.bestScore) }}>{toPersianDigits(p.bestScore)}٪</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    );
  }

  // ───────── Practice stage ─────────
  if (!item) return <EmptyState icon={<AudioLines className="h-8 w-8" />} title="تمرینی موجود نیست" />;

  const meta = CEFR_META[item.level as Cefr];
  const isContrast = item.contrastWord && item.contrastIpa;
  const okContrast = !item.contrastWord || !item.contrastIpa ? false : item.contrastWord.toLowerCase() === item.word.toLowerCase();
  void okContrast;
  const statusWord = item.contrastWord && item.contrastIpa ? item.contrastWord : null;
  const hasDistinctContrast = item.contrastWord && item.contrastIpa && item.contrastWord.toLowerCase() !== item.word.toLowerCase();
  void isContrast;
  void statusWord;

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button onClick={() => { stopSpeaking(); setStage('guide'); }} className="btn-ghost btn-sm"><ChevronRight className="h-4 w-4" /> بازگشت به راهنما</button>
        <div className="flex items-center gap-2">
          <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">{CATEGORY_LABEL[item.category] || item.category}</span>
          <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">{toPersianDigits(itemIndex + 1)}/{toPersianDigits(itemOrder.length)}</span>
        </div>
      </div>

      {lastXp ? <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: -6 }} className="pointer-events-none fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-amber-500 px-4 py-1.5 text-sm font-black text-white shadow-lg">{lastXp}</motion.div> : null}

      <AnimatePresence mode="wait">
        <motion.div key={`${item.id}-${targetMode}`} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }}>
          <div className="card overflow-hidden">
            {/* Target */}
            <div className="bg-gradient-to-br from-brand-600 to-accent-600 p-6 text-center text-white">
              <p className="en text-xs font-bold uppercase tracking-wider text-white/75" dir="ltr">{item.sound}</p>
              <p className="en mt-2 text-4xl font-black tracking-tight sm:text-5xl" dir="ltr">{item.word}</p>
              <p className="en mt-1.5 text-base text-white/85" dir="ltr">/{item.ipa}/</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="badge bg-white/15 text-white">سطح {item.level}</span>
                {item.bestScore > 0 ? <span className="badge bg-white/15 text-white">بهترین تو: {toPersianDigits(item.bestScore)}٪</span> : <span className="badge bg-white/15 text-white">اولین تمرین</span>}
              </div>
            </div>

            {/* Controls */}
            <div className="p-5 sm:p-6">
              {/* Mode toggle */}
              <div className="mx-auto mb-5 flex w-full max-w-xs rounded-xl bg-[var(--bg-soft)] p-1">
                {(['word', 'sentence'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setTargetMode(m); setResult(null); setTranscript(''); setErr(''); }}
                    className={cn('flex-1 rounded-lg px-3 py-2 text-xs font-bold transition', targetMode === m ? 'bg-[var(--bg-card)] text-brand-600 shadow-sm dark:text-brand-300' : 'text-[var(--fg-muted)]')}
                  >
                    {m === 'word' ? 'واژه' : 'جمله'}
                  </button>
                ))}
              </div>

              {/* Sentence context when practicing word */}
              {targetMode === 'word' ? (
                <div className="mb-4 rounded-2xl bg-[var(--bg-soft)] p-3.5 text-center">
                  <p className="en-block text-sm font-semibold leading-6" dir="ltr">{item.sentenceEn}</p>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">{item.sentenceFa}</p>
                </div>
              ) : null}

              {/* Listen buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button onClick={() => speak(targetText, { rate: 0.75 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> آرام</button>
                <button onClick={() => speak(targetText, { rate: 0.95 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> طبیعی</button>
                <button onClick={() => speak(targetText, { rate: 1.1 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> سریع</button>
                {hasDistinctContrast ? (
                  <button onClick={() => speak(item.contrastWord as string, { rate: 0.85 })} className="btn-ghost btn-sm">
                    <Volume2 className="h-4 w-4" /> مقایسه: <span className="en" dir="ltr">{item.contrastWord}</span> /{item.contrastIpa}/
                  </button>
                ) : null}
              </div>

              {/* Contrast note */}
              {hasDistinctContrast ? (
                <p className="mt-3 text-center text-[11px] text-[var(--fg-muted)]">
                  ⚠️ این واژه را با <span className="en font-bold" dir="ltr">{item.contrastWord}</span> اشتباه نگیر — تفاوت را بشنو و تکرار کن.
                </p>
              ) : null}

              {/* Mic */}
              <div className="mt-6 flex flex-col items-center gap-3">
                {supported ? (
                  <>
                    <div className="relative">
                      {listening ? <span className="absolute inset-0 animate-pulse-ring rounded-full bg-rose-500/40" /> : null}
                      <button
                        onClick={toggleMic}
                        disabled={submitting}
                        className={cn('relative z-10 grid h-24 w-24 place-items-center rounded-full text-white shadow-xl transition active:scale-95 disabled:opacity-60', listening ? 'bg-rose-500' : 'bg-accent-500 hover:bg-accent-400')}
                      >
                        {submitting ? <Spinner className="h-8 w-8" /> : listening ? <Square className="h-8 w-8" /> : <Mic className="h-9 w-9" />}
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-[var(--fg-muted)]">
                      {listening ? 'در حال شنیدن… حالا بگو!' : submitting ? 'در حال تحلیل تلفظ…' : 'دکمه را بزن، بعد از شنیدن صدا، کلمه/جمله را بگو'}
                    </p>
                    {interim ? <p className="en-block rounded-xl bg-[var(--bg-soft)] px-4 py-2 text-sm" dir="ltr">{interim}…</p> : null}
                  </>
                ) : (
                  <div className="w-full rounded-2xl bg-amber-500/10 p-4 text-center text-xs leading-6 text-amber-700 dark:text-amber-300">
                    مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند. با Chrome یا Edge باز کن تا صدایت تحلیل شود.
                    <div className="mt-2">
                      <button onClick={() => speak(targetText, { rate: 0.8 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> فقط گوش بده و تکرار کن</button>
                    </div>
                  </div>
                )}
              </div>

              {err ? <p className="mt-3 text-center text-xs leading-6 text-rose-500">{err}</p> : null}

              {/* Result */}
              {result ? (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-2xl border p-5">
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-around">
                    <ProgressRing value={result.score.score} size={110} stroke={10} color={scoreColor(result.score.score)}>
                      <div className="text-center">
                        <p className="text-2xl font-black leading-none">{toPersianDigits(result.score.score)}٪</p>
                        <p className="mt-0.5 text-[10px] text-[var(--fg-muted)]">{scoreLabelFa(result.score.score)}</p>
                      </div>
                    </ProgressRing>
                    <div className="flex-1 text-center sm:text-right">
                      <div className="flex items-center justify-center gap-2 sm:justify-start">
                        {result.score.exactMatch ? <Check className="h-5 w-5 text-accent-500" /> : result.score.score >= 70 ? <Check className="h-5 w-5 text-accent-500" /> : <XCircle className="h-5 w-5 text-rose-500" />}
                        <p className="text-sm font-bold">{result.score.feedbackFa}</p>
                      </div>
                      <p className="en-block mt-2 text-xs text-[var(--fg-muted)]" dir="ltr">شنیده شد: “{result.transcript}”</p>
                      <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{toPersianDigits(result.score.matchedWords)} از {toPersianDigits(result.score.totalWords)} واژه درست تلفظ شد</p>
                    </div>
                  </div>
                  {result.score.issuesFa.length ? (
                    <div className="mt-4 space-y-2">
                      {result.score.issuesFa.map((iss, i) => (
                        <div key={i} className="flex items-start gap-2 rounded-xl bg-amber-500/[.08] p-3 text-xs leading-6">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                          <span>{iss}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </motion.div>
              ) : null}

              {/* Tip */}
              <div className="mt-5 flex items-start gap-2 rounded-2xl bg-brand-500/[.07] p-3.5 text-xs leading-6">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div><span className="font-bold">نکتهٔ تلفظ: </span>{item.tipFa}</div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Nav */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button onClick={() => { stopSpeaking(); setItemIndex((i) => Math.max(0, i - 1)); }} disabled={itemIndex === 0} className="btn-ghost btn-sm"><ChevronRight className="h-4 w-4" /> قبلی</button>
        <button onClick={() => { setResult(null); setTranscript(''); setErr(''); setTargetMode('word'); }} className="btn-soft btn-sm"><RotateCcw className="h-4 w-4" /> تلاش دوباره</button>
        <button onClick={nextItem} className="btn-primary btn-sm">{itemIndex === itemOrder.length - 1 ? 'شروع دوباره از اول' : 'تمرین بعدی'} <ChevronLeft className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
