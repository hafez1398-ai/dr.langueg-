'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ListChecks, Languages, SpellCheck, Headphones, Shuffle, Play, Volume2, Check, XCircle, Info, ArrowLeft, RotateCcw, Trophy, Clock, Zap, Target,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, ProgressBar, Spinner, EmptyState } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';
import { speak, stopSpeaking } from '@/lib/speech';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { skillLabel } from '@/lib/client-utils';

interface Question {
  id: number; kind: string; skill: string; cefr: string; prompt: string; promptFa: string; options: string[]; audioText: string | null; explanationFa: string;
}
interface PracticeResponse { questions: Question[]; skill: string; level: string; weakestSkill: string | null; sessionId: string | null; total: number }
interface AnswerResponse { questionId: number; correct: boolean; correctIndex: number; explanationFa: string; skill: string; alreadyAnswered: boolean }
interface CompleteResponse { score: number; total: number; answered: number; correct: number; xpAwarded: number; totalXp: number; streak: number; newAchievements: Array<{ id: string; title_fa: string; icon: string }>; leveledUp: boolean; levelDown?: boolean; level?: string }

const SKILLS = [
  { id: 'mixed', label: 'تمرین ترکیبی', desc: 'واژگان + گرامر + شنیداری', icon: Shuffle, color: '#4562f0' },
  { id: 'vocab', label: 'واژگان', desc: 'معنی و کاربرد واژه‌ها', icon: Languages, color: '#12b98f' },
  { id: 'grammar', label: 'گرامر', desc: 'ساختار جمله و قواعد', icon: SpellCheck, color: '#8b5cf6' },
  { id: 'listening', label: 'شنیداری', desc: 'تشخیص واژه و جمله از صدا', icon: Headphones, color: '#f59e0b' },
];

export default function PracticePage() {
  const { success, error: toastError } = useToast();
  const { speakMeaning } = usePersianVoice();
  const [mode, setMode] = useState<'setup' | 'playing' | 'done'>('setup');
  const [skill, setSkill] = useState('mixed');
  const [count, setCount] = useState(10);
  const [weakest, setWeakest] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<AnswerResponse | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongOnes, setWrongOnes] = useState<Array<{ q: Question; chosen: number; correctIndex: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<CompleteResponse | null>(null);
  const [lastXp, setLastXp] = useState<string | null>(null);
  const questionShownAt = useRef(Date.now());
  const startedAt = useRef(Date.now());

  useEffect(() => {
    apiGet<PracticeResponse>('/api/practice?skill=mixed&count=4').then((d) => setWeakest(d.weakestSkill)).catch(() => {});
  }, []);

  const start = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiGet<PracticeResponse>(`/api/practice?skill=${skill}&count=${count}`);
      if (!d.questions.length) {
        toastError('سؤالی پیدا نشد', 'دستهٔ دیگری را امتحان کن.');
        return;
      }
      setQuestions(d.questions);
      setSessionId(d.sessionId);
      setIndex(0);
      setSelected(null);
      setFeedback(null);
      setCorrectCount(0);
      setWrongOnes([]);
      setSummary(null);
      setMode('playing');
      startedAt.current = Date.now();
      questionShownAt.current = Date.now();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [skill, count, toastError]);

  const q = questions[index];

  useEffect(() => {
    if (mode === 'playing' && q) {
      questionShownAt.current = Date.now();
      if (q.audioText) {
        const t = setTimeout(() => speak(q.audioText as string, { rate: 0.82 }), 350);
        return () => { clearTimeout(t); stopSpeaking(); };
      }
    }
  }, [mode, q]);

  const choose = async (i: number) => {
    if (!q || feedback) return;
    setSelected(i);
    try {
      if (!sessionId) {
        toastError('جلسهٔ تمرین معتبر نیست', 'تمرین را دوباره شروع کن.');
        return;
      }
      const res = await apiPost<AnswerResponse>('/api/practice/answer', { sessionId, questionId: q.id, answerIndex: i, timeMs: Date.now() - questionShownAt.current });
      setFeedback(res);
      if (res.correct) {
        setCorrectCount((c) => c + 1);
        setLastXp('+2 XP');
      } else {
        setWrongOnes((w) => [...w, { q, chosen: i, correctIndex: res.correctIndex }]);
        setLastXp(null);
      }
      // «پخش فارسی معنی»: after the answer is revealed, read the Persian
      // explanation aloud (it carries the meaning of the word in question).
      if (res.explanationFa) setTimeout(() => speakMeaning(res.explanationFa), 450);
      setTimeout(() => setLastXp(null), 900);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
      setSelected(null);
    }
  };

  const next = async () => {
    if (index >= questions.length - 1) {
      // finish — the server computes the score from the answers stored in this session
      setSubmitting(true);
      try {
        const res = await apiPost<CompleteResponse>('/api/practice/complete', {
          sessionId, minutes: Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)),
        });
        setSummary(res);
        setMode('done');
        if (res.score >= 70) success('تمرین تمام شد! 🎉', `${toPersianDigits(res.score)}٪ درست — عالی بود!`);
      } catch (e) {
        toastError('خطا در ثبت نتیجه', e instanceof Error ? e.message : '');
        setMode('done');
      } finally {
        setSubmitting(false);
      }
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
      setFeedback(null);
    }
  };

  const exit = () => {
    stopSpeaking();
    setMode('setup');
  };

  // ───────── Setup ─────────
  if (mode === 'setup') {
    return (
      <div>
        <PageHeader
          title="تمرین تطبیقی"
          subtitle="سیستم بر اساس سطح و نقاط ضعف تو سؤال انتخاب می‌کند — هر پاسخ، الگوی یادگیری تو را دقیق‌تر می‌کند"
          icon={<ListChecks className="h-6 w-6" />}
        />

        {weakest ? (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-brand-500/25 bg-brand-500/[.06] p-4 text-sm">
            <Target className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
            <div>
              <p className="font-bold text-brand-700 dark:text-brand-300">پیشنهاد هوشمند</p>
              <p className="mt-1 text-xs leading-6 text-[var(--fg-muted)]">
                ضعیف‌ترین مهارت فعلی تو «{skillLabel(weakest)}» است. تمرین بیشتر روی این مهارت، آمادگی سطح بعد را سریع‌تر بالا می‌برد.
              </p>
              <button onClick={() => setSkill(weakest === 'vocab' || weakest === 'grammar' || weakest === 'listening' ? weakest : 'mixed')} className="mt-2 text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
                انتخاب تمرین متناسب با ضعف من
              </button>
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SKILLS.map((s) => {
            const Icon = s.icon;
            const active = skill === s.id;
            return (
              <button key={s.id} onClick={() => setSkill(s.id)} className={cn('card flex flex-col items-start gap-2 p-4 text-right transition-all', active ? 'border-brand-500 ring-4 ring-brand-500/15' : 'hover:-translate-y-0.5 hover:shadow-soft')}>
                <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${s.color}1a`, color: s.color }}><Icon className="h-5 w-5" /></span>
                <span className="text-sm font-bold">{s.label}</span>
                <span className="text-[11px] text-[var(--fg-muted)]">{s.desc}</span>
              </button>
            );
          })}
        </div>

        <div className="card mt-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-2 text-xs font-bold text-[var(--fg-muted)]">تعداد سؤال</p>
            <div className="flex gap-2">
              {[5, 10, 15, 20].map((n) => (
                <button key={n} onClick={() => setCount(n)} className={cn('rounded-xl px-4 py-2 text-sm font-bold transition', count === n ? 'bg-brand-600 text-white shadow' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}>
                  {toPersianDigits(n)}
                </button>
              ))}
            </div>
          </div>
          <button onClick={start} disabled={loading} className="btn-primary px-8 text-base">
            {loading ? <Spinner className="h-4 w-4" /> : <Play className="h-5 w-5" />} شروع تمرین
          </button>
        </div>
      </div>
    );
  }

  // ───────── Done ─────────
  if (mode === 'done') {
    const total = summary?.total ?? questions.length;
    const pct = summary?.score ?? (total ? Math.round((correctCount / total) * 100) : 0);
    const correctShown = summary?.correct ?? correctCount;
    return (
      <div className="mx-auto max-w-2xl">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
          <div className="bg-gradient-to-b from-brand-600 to-accent-600 px-6 pb-8 pt-8 text-white">
            <Trophy className="mx-auto h-10 w-10 text-gold-400" />
            <h1 className="mt-2 text-2xl font-black">تمرین تمام شد!</h1>
            <p className="mt-1 text-sm text-white/80">{SKILLS.find((s) => s.id === skill)?.label} · سطح {questions[0]?.cefr || ''}</p>
            <p className="mt-3 text-4xl font-black">{toPersianDigits(pct)}٪</p>
            <p className="mt-1 text-sm text-white/85">{toPersianDigits(correctShown)} درست از {toPersianDigits(total)} سؤال</p>
          </div>
          <div className="space-y-4 p-6">
            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {summary ? <span className="badge bg-amber-500/10 text-amber-600 dark:text-amber-400"><Zap className="h-3.5 w-3.5" /> +{toPersianDigits(summary.xpAwarded)} XP</span> : null}
              {summary ? <span className="badge bg-orange-500/10 text-orange-600 dark:text-orange-400">🔥 {toPersianDigits(summary.streak)} روز پیوسته</span> : null}
              {summary?.leveledUp ? <span className="badge bg-gold-400/15 text-amber-600 dark:text-amber-300">🎉 ارتقای سطح به {summary.level}!</span> : null}
              {summary?.levelDown ? <span className="badge bg-slate-500/10 text-slate-600 dark:text-slate-300">سطح فعلی بر اساس عملکرد: {summary.level}</span> : null}
            </div>
            {summary?.newAchievements?.length ? (
              <div className="rounded-2xl bg-gold-400/10 p-3 text-xs">
                🏆 نشان جدید: {summary.newAchievements.map((a) => a.title_fa).join('، ')}
              </div>
            ) : null}

            {wrongOnes.length ? (
              <div className="text-right">
                <p className="mb-2 text-sm font-bold text-rose-600 dark:text-rose-400">📌 مرور اشتباه‌ها ({toPersianDigits(wrongOnes.length)})</p>
                <div className="space-y-2">
                  {wrongOnes.map((w) => (
                    <div key={w.q.id} className="card-soft p-3 text-xs">
                      <p className="en-block font-semibold" dir="ltr">{w.q.prompt}</p>
                      <p className="mt-1.5 text-rose-500">✕ پاسخ تو: <span className="en">{w.q.options[w.chosen]}</span></p>
                      <p className="text-accent-600 dark:text-accent-400">✓ پاسخ درست: <span className="en font-bold">{w.q.options[w.correctIndex]}</span></p>
                      {w.q.explanationFa ? <p className="mt-1 text-[var(--fg-muted)]">💡 {w.q.explanationFa}</p> : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm font-bold text-accent-600 dark:text-accent-400">✨ همه را درست زدی! فوق‌العاده بود.</p>
            )}

            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <button onClick={start} className="btn-primary"><RotateCcw className="h-4 w-4" /> تمرین دوباره</button>
              <button onClick={() => setMode('setup')} className="btn-ghost">تغییر نوع تمرین</button>
            </div>
            <Link href="/dashboard" className="btn-soft w-full">بازگشت به داشبورد</Link>
          </div>
        </motion.div>
      </div>
    );
  }

  // ───────── Playing ─────────
  if (!q) return null;
  const isListening = q.skill === 'listening' || q.kind === 'listen';

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button onClick={exit} className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> خروج</button>
        <div className="flex items-center gap-2">
          <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">{skillLabel(q.skill)}</span>
          <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">سطح {q.cefr}</span>
          <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">✓ {toPersianDigits(correctCount)}</span>
        </div>
      </div>

      <div className="mb-5 flex items-center gap-3">
        <ProgressBar value={((index + (feedback ? 1 : 0)) / questions.length) * 100} className="h-2.5" />
        <span className="shrink-0 text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(index + 1)}/{toPersianDigits(questions.length)}</span>
      </div>

      {lastXp ? <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: -6 }} className="pointer-events-none fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-amber-500 px-4 py-1.5 text-sm font-black text-white shadow-lg">{lastXp}</motion.div> : null}

      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }}>
          <div className="card p-5 sm:p-7">
            {q.promptFa ? <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{q.promptFa}</p> : null}

            {isListening && q.audioText ? (
              <div className="mt-5 flex flex-col items-center gap-3">
                <button onClick={() => speak(q.audioText as string, { rate: 0.82 })} className="relative grid h-20 w-20 place-items-center rounded-full bg-brand-600 text-white shadow-glow transition hover:bg-brand-500 active:scale-95">
                  <Volume2 className="h-8 w-8" />
                  <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-brand-500/40" />
                </button>
                <p className="text-[11px] text-[var(--fg-muted)]">گوش بده — چند بار هم می‌توانی پخش کنی</p>
              </div>
            ) : (
              <div className="mt-4 text-center">
                <p className={cn('text-lg font-bold leading-relaxed sm:text-xl', /[\u0600-\u06FF]/.test(q.prompt) ? '' : 'en')} dir={/[\u0600-\u06FF]/.test(q.prompt) ? 'rtl' : 'ltr'}>{q.prompt}</p>
                {!/[\u0600-\u06FF]/.test(q.prompt) ? <div className="mt-2 flex justify-center"><SpeakButton text={q.prompt} size="sm" variant="soft" /></div> : null}
              </div>
            )}

            <div className={cn('mt-6 grid gap-2.5', q.options.every((o) => o.length > 22) ? 'grid-cols-1' : 'sm:grid-cols-2')}>
              {q.options.map((opt, i) => {
                const revealed = !!feedback;
                const isCorrect = revealed && i === feedback!.correctIndex;
                const isWrongSel = revealed && i === selected && !feedback!.correct;
                const isSel = selected === i;
                return (
                  <button
                    key={`${opt}-${i}`}
                    onClick={() => choose(i)}
                    disabled={revealed}
                    className={cn(
                      'rounded-2xl border-2 px-4 py-3.5 text-sm font-bold transition-all',
                      !revealed && 'hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft',
                      !revealed && isSel && 'border-brand-500 bg-brand-500/10',
                      !revealed && !isSel && 'bg-[var(--bg-card)]',
                      revealed && isCorrect && 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300',
                      revealed && isWrongSel && 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400',
                      revealed && !isCorrect && !isWrongSel && 'opacity-55',
                    )}
                    dir={/[\u0600-\u06FF]/.test(opt) ? 'rtl' : 'ltr'}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={/[\u0600-\u06FF]/.test(opt) ? '' : 'en'}>{opt}</span>
                      {isCorrect ? <Check className="h-4 w-4 shrink-0 text-accent-500" /> : isWrongSel ? <XCircle className="h-4 w-4 shrink-0 text-rose-500" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            {feedback ? (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
                <div className={cn('flex items-start gap-2 rounded-xl p-3.5 text-xs leading-6', feedback.correct ? 'bg-accent-500/10 text-accent-800 dark:text-accent-300' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300')}>
                  {feedback.correct ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
                  <div>
                    <p className="font-bold">{feedback.correct ? 'درست بود! ✨' : `پاسخ درست: ${q.options[feedback.correctIndex]}`}</p>
                    {q.explanationFa ? (
                      <p className="mt-1 flex items-start gap-2 opacity-90">
                        <span>{q.explanationFa}</span>
                        <SpeakMeaningButton meaningFa={q.explanationFa} size="sm" className="shrink-0" />
                      </p>
                    ) : null}
                  </div>
                </div>
                <button onClick={next} disabled={submitting} className="btn-primary mt-4 w-full">
                  {submitting ? <Spinner className="h-4 w-4" /> : null}
                  {index >= questions.length - 1 ? 'دیدن نتیجه' : 'سؤال بعدی'} <ArrowLeft className="h-4 w-4" />
                </button>
              </motion.div>
            ) : null}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
