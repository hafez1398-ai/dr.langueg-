'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BookText, Volume2, Square, Check, XCircle, Lightbulb, ArrowLeft, RotateCcw, Trophy, Languages, Clock, Zap, Info, Eye, EyeOff } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { Spinner, ProgressBar, LevelBadge } from '@/components/ui';
import { BackLink } from '@/components/app-shell';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';
import { speak, stopSpeaking } from '@/lib/speech';
import { scoreColor } from '@/lib/client-utils';

interface Story {
  id: string; titleEn: string; titleFa: string; level: string; summaryFa: string; coverKey: string;
  paragraphs: Array<{ en: string; fa: string }>;
  vocab: Array<{ word: string; meaningFa: string }>;
  xp: number; estimatedMinutes: number;
}
interface DetailResponse { story: Story; questions: Array<{ prompt: string; options: string[] }>; progress: { status: string; progress: number; quizScore: number } }
interface CompleteResponse {
  score: number; correct: number; total: number; firstCompletion: boolean;
  details: Array<{ prompt: string; correct: boolean; answerIndex: number; explanationFa: string }>;
  activity: { xpAwarded: number; totalXp: number; streak: number; newAchievements: Array<{ id: string; title_fa: string; icon: string }>; leveledUp: boolean } | null;
}

const COVERS: Record<string, { emoji: string; grad: string }> = {
  cat: { emoji: '🐱', grad: 'from-amber-400 to-orange-500' },
  hospital: { emoji: '🏥', grad: 'from-sky-400 to-blue-600' },
  interview: { emoji: '💼', grad: 'from-violet-500 to-purple-700' },
  climate: { emoji: '🌍', grad: 'from-emerald-400 to-teal-600' },
  library: { emoji: '📚', grad: 'from-rose-400 to-pink-600' },
};

type Phase = 'read' | 'quiz' | 'result';

export default function StoryReaderPage() {
  const params = useParams<{ id: string }>();
  const { success, error: toastError, info } = useToast();
  const { speakMeaning } = usePersianVoice();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<Phase>('read');
  const [showFa, setShowFa] = useState<Record<number, boolean>>({});
  const [showAllFa, setShowAllFa] = useState(false);
  const [readingAll, setReadingAll] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<CompleteResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    apiGet<DetailResponse>(`/api/stories/${params.id}`).then(setData).catch((e) => setError(e instanceof Error ? e.message : 'خطا در بارگذاری داستان'));
    return () => { stopRef.current = true; stopSpeaking(); };
  }, [params.id]);

  const readAll = async () => {
    if (!data) return;
    if (readingAll) {
      stopRef.current = true;
      stopSpeaking();
      setReadingAll(false);
      return;
    }
    stopRef.current = false;
    setReadingAll(true);
    for (const p of data.story.paragraphs) {
      if (stopRef.current) break;
      await new Promise<void>((resolve) => {
        speak(p.en, {
          rate: 0.88,
          onEnd: () => resolve(),
        });
        setTimeout(resolve, Math.max(3000, p.en.length * 95));
      });
    }
    setReadingAll(false);
  };

  const submitQuiz = async () => {
    if (!data || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiPost<CompleteResponse>(`/api/stories/${params.id}/complete`, {
        answers: data.questions.map((_, i) => answers[i] ?? -1),
      });
      setResult(res);
      setPhase('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (res.score >= 70) success(`آفرین! ${toPersianDigits(res.score)}٪ درک مطلب`, res.firstCompletion && res.activity ? `+${toPersianDigits(res.activity.xpAwarded)} XP گرفتی` : '');
      else info('داستان را دوباره بخوان', `نمرهٔ درک مطلب: ${toPersianDigits(res.score)}٪ — با دقت بیشتر می‌توانی بهتر شوی.`);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  if (error) return <div className="card mx-auto mt-8 max-w-md p-8 text-center"><p className="text-sm text-rose-500">{error}</p><Link href="/stories" className="btn-primary mt-4">بازگشت به داستان‌ها</Link></div>;
  if (!data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const { story, questions, progress } = data;
  const cover = COVERS[story.coverKey] || { emoji: '📖', grad: 'from-brand-500 to-accent-500' };
  const answeredCount = Object.keys(answers).length;

  // ───────── Result ─────────
  if (phase === 'result' && result) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
          <div className="bg-gradient-to-b from-brand-600 to-accent-600 px-6 pb-8 pt-8 text-white">
            <div className="mx-auto mb-2 text-5xl">{cover.emoji}</div>
            <h1 className="text-2xl font-black">{story.titleFa}</h1>
            <p className="mt-3 text-4xl font-black">{toPersianDigits(result.score)}٪</p>
            <p className="mt-1 text-sm text-white/85">{toPersianDigits(result.correct)} پاسخ درست از {toPersianDigits(result.total)} سؤال درک مطلب</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
              {result.activity ? <span className="rounded-full bg-white/15 px-3 py-1">+{toPersianDigits(result.activity.xpAwarded)} XP</span> : null}
              {!result.firstCompletion ? <span className="rounded-full bg-white/15 px-3 py-1">تمرین دوباره (+۵ XP)</span> : null}
              {result.activity ? <span className="rounded-full bg-white/15 px-3 py-1">🔥 {toPersianDigits(result.activity.streak)} روز پیوسته</span> : null}
            </div>
          </div>
          <div className="space-y-3 p-5 text-right">
            {result.details.map((d, i) => (
              <div key={i} className={cn('rounded-xl border p-3 text-xs leading-6', d.correct ? 'border-accent-500/30 bg-accent-500/[.06]' : 'border-rose-500/30 bg-rose-500/[.05]')}>
                <div className="flex items-start gap-2">
                  {d.correct ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
                  <div>
                    <p className="en-block font-bold" dir="ltr">{d.prompt}</p>
                    <p className="mt-1 font-semibold">{d.correct ? 'درست!' : `پاسخ درست: ${questions[i]?.options[d.answerIndex]}`}</p>
                    {d.explanationFa ? <p className="mt-1 text-[var(--fg-muted)]">💡 {d.explanationFa}</p> : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="grid gap-2 border-t p-4 sm:grid-cols-2">
            <button onClick={() => { setPhase('quiz'); setAnswers({}); setResult(null); }} className="btn-ghost"><RotateCcw className="h-4 w-4" /> سؤالات دوباره</button>
            <Link href="/stories" className="btn-primary">داستان‌های دیگر <ArrowLeft className="h-4 w-4" /></Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/stories" label="همهٔ داستان‌ها" />

      {/* Cover */}
      <div className={`relative mt-3 overflow-hidden rounded-3xl bg-gradient-to-br ${cover.grad} p-6 text-white shadow-lg sm:p-8`}>
        <div className="absolute -left-8 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <span className="text-6xl drop-shadow sm:text-7xl">{cover.emoji}</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <LevelBadge level={story.level} />
              <span className="badge bg-white/20 text-white"><Clock className="h-3 w-3" /> {toPersianDigits(story.estimatedMinutes)} دقیقه</span>
              <span className="badge bg-white/20 text-white"><Zap className="h-3 w-3" /> {toPersianDigits(story.xp)} XP</span>
              {progress.status === 'completed' ? <span className="badge bg-white/25 text-white">✓ قبلاً خوانده‌ای ({toPersianDigits(Math.round(progress.quizScore))}٪)</span> : null}
            </div>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">{story.titleFa}</h1>
            <p className="en mt-0.5 text-sm text-white/85" dir="ltr">{story.titleEn}</p>
            <p className="mt-2 max-w-xl text-xs leading-6 text-white/85">{story.summaryFa}</p>
          </div>
        </div>
      </div>

      {phase === 'read' ? (
        <>
          {/* Toolbar */}
          <div className="card mt-4 flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="flex flex-wrap gap-2">
              <button onClick={readAll} className="btn-soft btn-sm">
                {readingAll ? <><Square className="h-3.5 w-3.5" /> توقف پخش</> : <><Volume2 className="h-3.5 w-3.5" /> پخش کل داستان</>}
              </button>
              <button onClick={() => { const next = !showAllFa; setShowAllFa(next); if (!next) setShowFa({}); }} className="btn-ghost btn-sm">
                {showAllFa ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {showAllFa ? 'پنهان کردن ترجمه‌ها' : 'نمایش همهٔ ترجمه‌ها'}
              </button>
            </div>
            <span className="text-[11px] text-[var(--fg-muted)]">روی هر پاراگراف کلیک کن تا ترجمه‌اش را ببینی</span>
          </div>

          {/* Paragraphs */}
          <div className="mt-4 space-y-3">
            {story.paragraphs.map((p, i) => {
              const fa = showAllFa || showFa[i];
              return (
                <div key={i} className="card p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500/10 text-[11px] font-bold text-brand-600 dark:text-brand-300">{toPersianDigits(i + 1)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="en-block text-base leading-8 sm:text-lg sm:leading-9" dir="ltr">{p.en}</p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <SpeakButton text={p.en} size="sm" rate={0.88} />
                        <button
                          onClick={() => {
                            const next = !(showAllFa || showFa[i]);
                            setShowFa((s) => ({ ...s, [i]: next }));
                            if (next) speakMeaning(p.fa);
                          }}
                          className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-300"
                        >
                          <Languages className="ml-1 inline h-3.5 w-3.5" /> {fa ? 'پنهان کردن ترجمه' : 'نمایش ترجمهٔ فارسی'}
                        </button>
                      </div>
                      {fa ? <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-2.5 rounded-xl bg-[var(--bg-soft)] p-3 text-sm leading-8 text-[var(--fg-muted)]">{p.fa}</motion.p> : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Vocab */}
          {story.vocab.length ? (
            <div className="card mt-4 p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Lightbulb className="h-4 w-4 text-amber-500" /> واژه‌های کلیدی داستان</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {story.vocab.map((v, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-soft)] p-2.5">
                    <div>
                      <p className="en text-sm font-bold" dir="ltr">{v.word}</p>
                      <p className="flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                        {v.meaningFa}
                        <SpeakMeaningButton meaningFa={v.meaningFa} size="sm" />
                      </p>
                    </div>
                    <SpeakButton text={v.word} size="sm" rate={0.85} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <button onClick={() => { stopSpeaking(); setReadingAll(false); setPhase('quiz'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="btn-primary mt-5 w-full text-base">
            داستان را خواندم — برو به سؤالات درک مطلب ({toPersianDigits(questions.length)} سؤال) <ArrowLeft className="h-5 w-5" />
          </button>
        </>
      ) : null}

      {phase === 'quiz' ? (
        <div className="card mt-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold"><Trophy className="h-5 w-5 text-amber-500" /> سؤالات درک مطلب</h2>
            <span className="text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(answeredCount)} از {toPersianDigits(questions.length)} پاسخ داده شد</span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--fg-muted)]">اگر لازم شد، می‌توانی برگردی و داستان را دوباره بخوانی.</p>

          <div className="mt-4 space-y-4">
            {questions.map((q, qi) => (
              <div key={qi} className="rounded-2xl border bg-[var(--bg-soft)] p-4">
                <p className="en-block text-sm font-bold leading-7 sm:text-base" dir="ltr">{q.prompt}</p>
                <div className="mt-3 grid gap-2">
                  {q.options.map((opt, oi) => {
                    const isSel = answers[qi] === oi;
                    return (
                      <button
                        key={oi}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={cn('en flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-right text-sm font-semibold transition-all', isSel ? 'border-brand-500 bg-brand-500/10' : 'border-[var(--border)] bg-[var(--bg-card)] hover:border-brand-300')}
                        dir="ltr"
                      >
                        <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold', isSel ? 'border-brand-500 bg-brand-500 text-white' : 'text-[var(--fg-subtle)]')}>{String.fromCharCode(65 + oi)}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button onClick={() => setPhase('read')} className="btn-ghost">بازگشت به داستان</button>
            <button onClick={submitQuiz} disabled={answeredCount < questions.length || submitting} className="btn-primary flex-1">
              {submitting ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />} ثبت پاسخ‌ها و دیدن نتیجه
            </button>
          </div>
          {answeredCount < questions.length ? <p className="mt-2 text-center text-[11px] text-[var(--fg-subtle)]">برای ثبت، به همهٔ سؤالات پاسخ بده.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
