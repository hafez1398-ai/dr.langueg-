'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ArrowLeft, Check, XCircle, Sparkles, Volume2, Mic, Square, RotateCcw, BookOpen, Trophy, Zap, Clock,
  ChevronLeft, Lightbulb, Info, Languages, PartyPopper, ArrowRight, Play, CircleCheck, Home, Eye,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { PictureCard } from '@/components/picture-card';
import { ProgressBar, Spinner, LevelBadge } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';
import { speak, createRecognizer, recognitionSupported, speechErrorMessage, stopSpeaking } from '@/lib/speech';
import { clientShuffle, normalizeSentence, scoreColor } from '@/lib/client-utils';

interface Section { id: number; kind: string; sortOrder: number; payload: Record<string, unknown> }
interface LessonData {
  lesson: { id: string; titleFa: string; titleEn: string; subtitleFa: string; type: string; cefr: string; estimatedMinutes: number; xp: number; unitTitleFa: string; unitTitleEn: string; courseId: string };
  sections: Section[];
  progress: { status: string; score: number; attempts: number } | null;
}
interface GradeResponse {
  attemptId: string; sectionId: number; kind: string; correct: boolean; score: number; skipped: boolean; alreadyAnswered: boolean;
  correctIndex?: number; correctText?: string; correctTokens?: string[];
}

interface CompleteResult {
  score: number; bestScore: number; firstCompletion: boolean; xpAwarded: number; totalXp: number; streak: number;
  leveledUp: boolean; levelDown?: boolean; level?: string;
  newAchievements: Array<{ id: string; title_fa: string; description_fa: string; icon: string; xp: number }>;
  vocabAdded: number; nextLesson: { id: string; title_fa: string } | null;
}

export default function LessonPlayerPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { success, error: toastError, info } = useToast();

  const [data, setData] = useState<LessonData | null>(null);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const attemptIdRef = useRef<string | null>(null);
  const gradeChain = useRef<Promise<unknown>>(Promise.resolve());
  const [answered, setAnswered] = useState(false);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [xpFloat, setXpFloat] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [done, setDone] = useState<CompleteResult | null>(null);
  const [showExit, setShowExit] = useState(false);
  const startedAt = useRef<number>(Date.now());
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiGet<LessonData>(`/api/lessons/${params.id}`)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'خطا در بارگذاری درس'));
  }, [params.id]);

  const sections = useMemo(() => data?.sections || [], [data]);
  const current = sections[index];

  const scrollTop = () => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  const complete = useCallback(async () => {
    setCompleting(true);
    try {
      // Wait for any in-flight section grading so the attempt holds every answer.
      try { await gradeChain.current; } catch { /* grading errors are surfaced separately */ }
      const res = await apiPost<CompleteResult>(`/api/lessons/${params.id}/complete`, {
        attemptId: attemptIdRef.current || undefined,
        timeSpentSec: Math.round((Date.now() - startedAt.current) / 1000),
      });
      setDone(res);
      stopSpeaking();
    } catch (e) {
      toastError('ثبت درس انجام نشد', e instanceof Error ? e.message : '');
    } finally {
      setCompleting(false);
    }
  }, [params.id, toastError]);

  const goNext = useCallback(() => {
    stopSpeaking();
    setAnswered(false);
    setLastCorrect(null);
    if (index >= sections.length - 1) {
      complete();
    } else {
      setIndex((i) => i + 1);
      scrollTop();
    }
  }, [index, sections.length, complete]);

  /** Grade one section on the server and store the answer in the lesson attempt. */
  const gradeOnServer = useCallback((sectionId: number, answer: { kind: 'choice'; index: number } | { kind: 'tokens'; tokens: string[] } | { kind: 'speak'; transcript: string }) => {
    const run = gradeChain.current.then(async () => {
      const res = await apiPost<GradeResponse>(`/api/lessons/${params.id}/grade`, {
        attemptId: attemptIdRef.current || undefined,
        sectionId,
        answer,
      });
      attemptIdRef.current = res.attemptId;
      setAttemptId(res.attemptId);
      return res;
    });
    gradeChain.current = run.catch(() => undefined);
    return run;
  }, [params.id]);

  const handleGraded = useCallback(async (
    kind: string,
    answer: { kind: 'choice'; index: number } | { kind: 'tokens'; tokens: string[] },
    xp = 10,
  ): Promise<GradeResponse | null> => {
    if (answered) return null;
    setAnswered(true);
    try {
      const res = await gradeOnServer(current?.id ?? 0, answer);
      setLastCorrect(res.correct);
      if (res.correct) {
        setXpFloat(`+${xp} XP`);
        setTimeout(() => setXpFloat(null), 1200);
      }
      return res;
    } catch (e) {
      toastError('پاسخ روی سرور ثبت نشد', e instanceof Error ? e.message : '');
      return null;
    }
  }, [answered, current?.id, gradeOnServer, toastError]);

  const handleSpeakResult = useCallback(async (localScore: number, transcript: string): Promise<number | null> => {
    const text = transcript.trim();
    if (!text) return null; // skipped — nothing was heard, so nothing is recorded
    setAnswered(true);
    try {
      const res = await gradeOnServer(current?.id ?? 0, { kind: 'speak', transcript: text });
      setLastCorrect(res.correct);
      return res.score;
    } catch (e) {
      toastError('نتیجهٔ گفتار روی سرور ثبت نشد', e instanceof Error ? e.message : '');
      setLastCorrect(localScore >= 60);
      return null;
    }
  }, [current?.id, gradeOnServer, toastError]);

  if (error) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-sm text-rose-500">{error}</p>
        <Link href="/courses" className="btn-primary mt-4">بازگشت به دوره‌ها</Link>
      </div>
    );
  }
  if (!data) {
    return <div className="grid min-h-[60vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  }

  // ─────────── Completion screen ───────────
  if (done) {
    return (
      <div className="mx-auto max-w-2xl">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
          <div className="relative bg-gradient-to-b from-brand-600 to-brand-500 px-6 pb-10 pt-8 text-white">
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-white/20">
              <PartyPopper className="h-8 w-8 text-gold-400" />
            </div>
            <h1 className="text-2xl font-black">آفرین! درس تمام شد 🎉</h1>
            <p className="mt-1 text-sm text-white/80">{data.lesson.titleFa}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 px-6 -mt-6">
            <div className="card p-4">
              <p className="text-[11px] text-[var(--fg-muted)]">نمرهٔ این دور</p>
              <p className="mt-1 text-2xl font-black" style={{ color: scoreColor(done.score) }}>{toPersianDigits(done.score)}٪</p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] text-[var(--fg-muted)]">بیشترین امتیاز</p>
              <p className="mt-1 text-2xl font-black text-brand-600 dark:text-brand-300">{toPersianDigits(done.bestScore)}٪</p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] text-[var(--fg-muted)]">XP دریافت‌شده</p>
              <p className="mt-1 text-2xl font-black text-amber-500">+{toPersianDigits(done.xpAwarded)}</p>
            </div>
          </div>

          <div className="space-y-3 p-6 text-right">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="badge bg-orange-500/10 text-orange-600 dark:text-orange-400">🔥 زنجیره: {toPersianDigits(done.streak)} روز</span>
              <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">⚡ مجموع: {toPersianDigits(done.totalXp.toLocaleString('en-US'))} XP</span>
              {done.vocabAdded > 0 ? <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">📚 {toPersianDigits(done.vocabAdded)} واژه به جعبهٔ مرور اضافه شد</span> : null}
              {done.leveledUp ? <span className="badge bg-gold-400/15 text-amber-600 dark:text-amber-300">🎉 ارتقای سطح به {done.level}!</span> : null}
              {done.levelDown ? <span className="badge bg-slate-500/10 text-slate-600 dark:text-slate-300">سطح فعلی بر اساس عملکرد: {done.level}</span> : null}
            </div>

            {done.newAchievements.length ? (
              <div className="rounded-2xl bg-gold-400/10 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300"><Trophy className="h-4 w-4" /> نشان‌های جدید</p>
                <div className="space-y-1.5">
                  {done.newAchievements.map((a) => (
                    <p key={a.id} className="text-xs"><span className="font-bold">{a.title_fa}</span> — <span className="text-[var(--fg-muted)]">{a.description_fa}</span></p>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              {done.nextLesson && done.nextLesson.id !== data.lesson.id ? (
                <button onClick={() => router.push(`/lessons/${done.nextLesson!.id}`)} className="btn-primary">
                  درس بعدی: {done.nextLesson.title_fa.length > 22 ? done.nextLesson.title_fa.slice(0, 22) + '…' : done.nextLesson.title_fa} <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <Link href="/courses" className="btn-primary">بازگشت به دوره‌ها <ArrowLeft className="h-4 w-4" /></Link>
              )}
              <button onClick={() => window.location.reload()} className="btn-ghost"><RotateCcw className="h-4 w-4" /> تمرین دوباره</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href="/dashboard" className="btn-soft"><Home className="h-4 w-4" /> داشبورد</Link>
              <Link href="/vocabulary/review" className="btn-soft"><Languages className="h-4 w-4" /> مرور واژگان</Link>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─────────── Pre-start intro ───────────
  if (!started) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card overflow-hidden">
          <div className="relative bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 p-7 text-white">
            <div className="absolute -left-8 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <p className="relative text-xs font-medium text-white/75">{data.lesson.unitTitleFa} · سطح {data.lesson.cefr}</p>
            <h1 className="relative mt-1 text-2xl font-black sm:text-3xl">{data.lesson.titleFa}</h1>
            <p className="en-block relative mt-1 text-sm text-white/80" dir="ltr">{data.lesson.titleEn}</p>
            <p className="relative mt-3 text-sm leading-6 text-white/85">{data.lesson.subtitleFa}</p>
            <div className="relative mt-4 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1"><Clock className="h-3.5 w-3.5" /> {toPersianDigits(data.lesson.estimatedMinutes)} دقیقه</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1"><Zap className="h-3.5 w-3.5" /> {toPersianDigits(data.lesson.xp)} XP</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1"><BookOpen className="h-3.5 w-3.5" /> {toPersianDigits(sections.length)} بخش تعاملی</span>
              {data.progress?.status === 'completed' ? <span className="inline-flex items-center gap-1 rounded-full bg-accent-400/30 px-3 py-1"><Check className="h-3.5 w-3.5" /> قبلاً کامل شده (نمره {toPersianDigits(Math.round(data.progress.score))}٪)</span> : null}
            </div>
          </div>
          <div className="space-y-4 p-6">
            <div className="rounded-2xl bg-[var(--bg-soft)] p-4 text-sm leading-7">
              <p className="mb-1 flex items-center gap-1.5 font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> در این درس چه می‌کنی؟</p>
              <p className="text-xs leading-6 text-[var(--fg-muted)]">
                واژه‌ها را با تصویر و صدا یاد می‌گیری، جمله می‌سازی، گرامر را کشف می‌کنی و در پایان با صدای بلند تمرین می‌کنی.
                سعی کن معنی فارسی را فقط وقتی لازم شد ببینی — مغز با تصویر و موقعیت، زبان را عمیق‌تر یاد می‌گیرد.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button onClick={() => { setStarted(true); startedAt.current = Date.now(); }} className="btn-primary flex-1 text-base">
                <Play className="h-5 w-5" /> شروع درس
              </button>
              <Link href="/courses" className="btn-ghost">بازگشت به دوره‌ها</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = ((index + (answered ? 1 : 0)) / Math.max(1, sections.length)) * 100;

  return (
    <div className="mx-auto max-w-3xl" ref={scrollRef}>
      {/* Top bar */}
      <div className="sticky top-14 z-20 -mx-4 mb-5 flex items-center gap-3 bg-[var(--bg)]/90 px-4 py-3 backdrop-blur md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
        <button onClick={() => setShowExit(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[var(--fg-muted)] hover:bg-black/5 dark:hover:bg-white/5" aria-label="خروج از درس">
          <X className="h-5 w-5" />
        </button>
        <ProgressBar value={progressPct} className="h-3" />
        <span className="shrink-0 text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(index + 1)}/{toPersianDigits(sections.length)}</span>
      </div>

      {xpFloat ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: -10 }} className="pointer-events-none fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-amber-500 px-4 py-1.5 text-sm font-black text-white shadow-lg">
          {xpFloat}
        </motion.div>
      ) : null}

      <AnimatePresence mode="wait">
        <motion.div key={current.id} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.22 }}>
          {current.kind === 'info' && (
            <InfoSection
              titleFa={String(current.payload.titleFa || '')}
              bodyFa={String(current.payload.bodyFa || '')}
              isFinal={index === sections.length - 1}
              onNext={goNext}
              lessonTitle={data.lesson.titleFa}
            />
          )}
          {current.kind === 'vocab_card' && (
            <VocabCardSection payload={current.payload} onNext={goNext} />
          )}
          {current.kind === 'image_choose' && (
            <ImageChooseSection
              key={current.id}
              payload={current.payload}
              answered={answered}
              onAnswer={(answer) => handleGraded('image_choose', answer)}
              onNext={goNext}
            />
          )}
          {current.kind === 'listen_choose' && (
            <ListenChooseSection
              key={current.id}
              payload={current.payload}
              answered={answered}
              onAnswer={(answer) => handleGraded('listen_choose', answer)}
              onNext={goNext}
            />
          )}
          {current.kind === 'build_sentence' && (
            <BuildSentenceSection
              key={current.id}
              payload={current.payload}
              answered={answered}
              onAnswer={(answer) => handleGraded('build_sentence', answer, 15)}
              onNext={goNext}
            />
          )}
          {current.kind === 'grammar_note' && (
            <GrammarNoteSection payload={current.payload} onNext={goNext} />
          )}
          {current.kind === 'fill_blank' && (
            <FillBlankSection
              key={current.id}
              payload={current.payload}
              answered={answered}
              onAnswer={(answer) => handleGraded('fill_blank', answer)}
              onNext={goNext}
            />
          )}
          {current.kind === 'dialogue' && (
            <DialogueSection payload={current.payload} onNext={goNext} />
          )}
          {current.kind === 'speak' && (
            <SpeakSection
              key={current.id}
              payload={current.payload}
              answered={answered}
              onResult={handleSpeakResult}
              onNext={goNext}
            />
          )}
          {!['info', 'vocab_card', 'image_choose', 'listen_choose', 'build_sentence', 'grammar_note', 'fill_blank', 'dialogue', 'speak'].includes(current.kind) && (
            <div className="card p-6 text-center">
              <p className="text-sm text-[var(--fg-muted)]">این بخش ({current.kind}) در این نسخه نمایش داده نمی‌شود.</p>
              <button onClick={goNext} className="btn-primary mt-4">ادامه</button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Feedback bar for graded sections */}
      {answered && lastCorrect !== null && current.kind !== 'speak' && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className={cn('fixed inset-x-0 bottom-0 z-30 border-t p-4 pb-5', lastCorrect ? 'border-accent-500/30 bg-accent-500/10 backdrop-blur' : 'border-rose-500/30 bg-rose-500/10 backdrop-blur')}
        >
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full text-white', lastCorrect ? 'bg-accent-500' : 'bg-rose-500')}>
                {lastCorrect ? <Check className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              </span>
              <div>
                <p className={cn('text-sm font-black', lastCorrect ? 'text-accent-700 dark:text-accent-300' : 'text-rose-600 dark:text-rose-400')}>
                  {lastCorrect ? 'عالی بود! درست بود ✨' : 'نزدیک بود! دوباره یادت باشه'}
                </p>
                <p className="text-xs text-[var(--fg-muted)]">{lastCorrect ? 'ادامه بده' : 'توضیح را بالا بخوان و ادامه بده'}</p>
              </div>
            </div>
            <button onClick={goNext} className={cn('btn shrink-0 px-6 text-white', lastCorrect ? 'bg-accent-500 hover:bg-accent-400' : 'bg-rose-500 hover:bg-rose-400')}>
              ادامه <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}

      {completing ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 backdrop-blur-sm">
          <div className="card flex items-center gap-3 p-6"><Spinner className="text-brand-500" /><span className="text-sm font-bold">در حال ثبت نتیجه…</span></div>
        </div>
      ) : null}

      {/* Exit modal */}
      {showExit ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => setShowExit(false)}>
          <div className="card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold">از درس خارج می‌شوی؟</h3>
            <p className="mt-2 text-xs leading-6 text-[var(--fg-muted)]">پیشرفت این دور ذخیره نمی‌شود. هر وقت خواستی می‌توانی از اول شروع کنی.</p>
            <div className="mt-5 flex gap-2">
              <Link href="/courses" className="btn-danger flex-1">بله، خروج</Link>
              <button onClick={() => setShowExit(false)} className="btn-primary flex-1">ادامهٔ درس</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ─────────────────────────── Info ───────────────────────────
function InfoSection({ titleFa, bodyFa, isFinal, onNext, lessonTitle }: { titleFa: string; bodyFa: string; isFinal: boolean; onNext: () => void; lessonTitle: string }) {
  return (
    <div className="card p-6 text-center sm:p-10">
      <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-500/10 text-brand-500">
        {isFinal ? <Trophy className="h-8 w-8 text-gold-500" /> : <Sparkles className="h-8 w-8" />}
      </div>
      <h2 className="text-xl font-black sm:text-2xl">{titleFa || (isFinal ? 'تمام شد!' : lessonTitle)}</h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[var(--fg-muted)]">{bodyFa}</p>
      <button onClick={onNext} className="btn-primary mx-auto mt-6 px-8">
        {isFinal ? 'دیدن نتیجه و دریافت XP' : 'بزن بریم'} <ArrowLeft className="h-4 w-4" />
      </button>
    </div>
  );
}

// ─────────────────────────── Vocab card ───────────────────────────
function VocabCardSection({ payload, onNext }: { payload: Record<string, unknown>; onNext: () => void }) {
  const [showFa, setShowFa] = useState(false);
  const { speakMeaning } = usePersianVoice();
  const word = String(payload.word || '');
  const ipa = String(payload.ipa || '');
  const meaningFa = String(payload.meaningFa || '');
  const exampleEn = String(payload.exampleEn || '');
  const exampleFa = String(payload.exampleFa || '');
  const imageKey = String(payload.imageKey || '');
  const synonyms = (payload.synonyms as string[]) || [];
  const antonyms = (payload.antonyms as string[]) || [];

  useEffect(() => {
    const t = setTimeout(() => speak(word, { rate: 0.85 }), 350);
    return () => { clearTimeout(t); stopSpeaking(); };
  }, [word]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col items-center gap-5 p-6 sm:p-8">
        <div className="animate-pop">
          <PictureCard imageKey={imageKey} size="lg" label={word} />
        </div>
        <div className="text-center" dir="ltr">
          <h2 className="en text-3xl font-black tracking-tight sm:text-4xl">{word}</h2>
          <p className="en mt-1 text-sm text-[var(--fg-muted)]">/{ipa}/</p>
        </div>
        <SpeakButton text={word} size="lg" variant="solid" rate={0.85} label="گوش بده" />
        {!showFa ? (
          <button onClick={() => { setShowFa(true); speakMeaning(meaningFa); }} className="btn-ghost btn-sm text-xs"><Eye className="h-3.5 w-3.5" /> نمایش معنی فارسی</button>
        ) : (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md space-y-3 text-center">
            <p className="flex items-center justify-center gap-2 text-lg font-bold text-brand-600 dark:text-brand-300">
              {meaningFa}
              <SpeakMeaningButton meaningFa={meaningFa} size="sm" />
            </p>
            <div className="card-soft p-4 text-right">
              <p className="en-block text-sm font-semibold" dir="ltr">{exampleEn}</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--fg-muted)]">{exampleFa}</p>
                <SpeakButton text={exampleEn} size="sm" />
              </div>
            </div>
            {(synonyms.length > 0 || antonyms.length > 0) ? (
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
                {synonyms.length ? <span className="badge bg-accent-500/10 text-accent-700 dark:text-accent-300">مترادف: <span className="en">{synonyms.join(', ')}</span></span> : null}
                {antonyms.length ? <span className="badge bg-rose-500/10 text-rose-600 dark:text-rose-400">متضاد: <span className="en">{antonyms.join(', ')}</span></span> : null}
              </div>
            ) : null}
          </motion.div>
        )}
      </div>
      <div className="border-t bg-[var(--bg-soft)] p-4">
        <button onClick={onNext} className="btn-primary w-full">فهمیدم، ادامه <ArrowLeft className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

// ─────────────────────────── Image choose ───────────────────────────
type ChoiceAnswer = { kind: 'choice'; index: number };
type TokensAnswer = { kind: 'tokens'; tokens: string[] };
type AnswerResult = GradeResponse | null;

function ImageChooseSection({ payload, answered, onAnswer, onNext }: {
  payload: Record<string, unknown>; answered: boolean; onAnswer: (answer: ChoiceAnswer) => Promise<AnswerResult>; onNext: () => void;
}) {
  const target = payload.target as { word: string; imageKey: string; meaningFa: string };
  const options = payload.options as Array<{ word: string; imageKey: string }>;
  const explanationFa = String(payload.explanationFa || '');
  const [selected, setSelected] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctIndex: number } | null>(null);
  const { speakMeaning } = usePersianVoice();

  const choose = async (i: number) => {
    if (answered || selected !== null) return;
    setSelected(i);
    const res = await onAnswer({ kind: 'choice', index: i });
    const correct = res ? res.correct : false;
    setVerdict({ correct, correctIndex: typeof res?.correctIndex === 'number' ? res.correctIndex : -1 });
    if (correct) {
      // English word first, then the Persian meaning (chained so the Persian
      // voice does not cut the English pronunciation off mid-word).
      speak(target.word, { rate: 0.85, onEnd: () => speakMeaning(target.meaningFa) });
    }
  };

  const revealed = verdict !== null;
  return (
    <div className="card p-5 sm:p-7">
      <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{String(payload.prompt || 'کدام تصویر با این واژه مطابقت دارد؟')}</p>
      <div className="mt-3 flex flex-col items-center gap-2">
        <h2 className="en text-3xl font-black" dir="ltr">{target.word}</h2>
        <SpeakButton text={target.word} size="sm" variant="soft" rate={0.8} />
      </div>
      <div className={cn('mt-6 grid gap-4 sm:grid-cols-3', revealed && selected !== verdict.correctIndex && 'animate-shake')}>
        {options.map((o, i) => (
          <button key={i} onClick={() => choose(i)} disabled={answered || revealed} className="flex flex-col items-center gap-2 rounded-2xl p-2">
            <PictureCard
              imageKey={o.imageKey}
              size="lg"
              selected={selected === i}
              disabled={answered || revealed}
              state={revealed ? (i === verdict.correctIndex ? 'correct' : selected === i ? 'wrong' : 'idle') : selected === i ? 'idle' : 'idle'}
            />
          </button>
        ))}
      </div>
      {revealed ? <Explanation text={explanationFa} correct={verdict.correct} /> : null}
    </div>
  );
}

// ─────────────────────────── Listen choose ───────────────────────────
function ListenChooseSection({ payload, answered, onAnswer, onNext }: {
  payload: Record<string, unknown>; answered: boolean; onAnswer: (answer: ChoiceAnswer) => Promise<AnswerResult>; onNext: () => void;
}) {
  const audioText = String(payload.audioText || '');
  const options = (payload.options as string[]) || [];
  const explanationFa = String(payload.explanationFa || '');
  const translationFa = String(payload.translationFa || '');
  const [selected, setSelected] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctIndex: number } | null>(null);
  const [plays, setPlays] = useState(0);
  const { speakMeaning } = usePersianVoice();

  const play = () => {
    setPlays((p) => p + 1);
    speak(audioText, { rate: 0.8 });
  };

  const choose = async (i: number) => {
    if (answered || selected !== null) return;
    setSelected(i);
    const res = await onAnswer({ kind: 'choice', index: i });
    const correct = res ? res.correct : false;
    setVerdict({ correct, correctIndex: typeof res?.correctIndex === 'number' ? res.correctIndex : -1 });
    // The learner just picked the word they heard → read its Persian meaning.
    if (correct) speakMeaning(translationFa);
  };

  const revealed = verdict !== null;
  return (
    <div className="card p-5 sm:p-7">
      <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{String(payload.prompt || 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.')}</p>
      <div className="mt-6 flex flex-col items-center gap-3">
        <button onClick={play} className="relative grid h-20 w-20 place-items-center rounded-full bg-brand-600 text-white shadow-glow transition hover:bg-brand-500 active:scale-95">
          <Volume2 className="h-8 w-8" />
          <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-brand-500/40" />
        </button>
        <p className="text-[11px] text-[var(--fg-muted)]">{plays === 0 ? 'برای پخش کلیک کن' : `${toPersianDigits(plays)} بار پخش شد — دوباره گوش بده`}</p>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {options.map((opt, i) => {
          const isCorrect = revealed && i === verdict.correctIndex;
          const isSel = selected === i;
          return (
            <button
              key={`${opt}-${i}`}
              onClick={() => choose(i)}
              disabled={answered || revealed}
              className={cn(
                'en rounded-2xl border-2 px-4 py-4 text-base font-bold transition-all',
                !revealed && 'hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft',
                revealed && isCorrect && 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300',
                revealed && isSel && !isCorrect && 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400',
                !revealed && isSel && 'border-brand-500',
              )}
              dir="ltr"
            >
              {opt}
            </button>
          );
        })}
      </div>
      {revealed ? <Explanation text={explanationFa} correct={verdict.correct} /> : null}
    </div>
  );
}

// ─────────────────────────── Build sentence ───────────────────────────
function BuildSentenceSection({ payload, answered, onAnswer, onNext }: {
  payload: Record<string, unknown>; answered: boolean; onAnswer: (answer: TokensAnswer) => Promise<AnswerResult>; onNext: () => void;
}) {
  const tokens = (payload.tokens as string[]) || [];
  const translation = String(payload.translation || '');
  const explanationFa = String(payload.explanationFa || '');
  const [picked, setPicked] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctTokens: string[] } | null>(null);
  const { speakMeaning } = usePersianVoice();

  const pick = (i: number) => {
    if (answered || verdict || picked.includes(i)) return;
    setPicked((p) => [...p, i]);
  };
  const unpick = (i: number) => {
    if (answered || verdict) return;
    setPicked((p) => p.filter((x) => x !== i));
  };
  const check = async () => {
    if (answered || verdict) return;
    const built = picked.map((i) => tokens[i]);
    const res = await onAnswer({ kind: 'tokens', tokens: built });
    const correct = res ? res.correct : false;
    const correctTokens = res && Array.isArray(res.correctTokens) ? res.correctTokens : [];
    setVerdict({ correct, correctTokens });
    if (correct) {
      speak(correctTokens.join(' ') || built.join(' '), { rate: 0.9, onEnd: () => speakMeaning(translation) });
    }
  };

  const remaining = tokens.map((t, i) => ({ t, i })).filter(({ i }) => !picked.includes(i));
  const revealed = verdict !== null;

  return (
    <div className="card p-5 sm:p-7">
      <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{String(payload.promptFa || 'واژه‌ها را مرتب کن تا جملهٔ درست ساخته شود.')}</p>
      <div className="mt-2 flex items-center justify-center gap-2 text-center">
        <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">{translation}</p>
        {translation ? <SpeakMeaningButton meaningFa={translation} size="sm" /> : null}
        {!revealed ? <button onClick={() => setShowHint((s) => !s)} className="text-[11px] text-[var(--fg-subtle)] underline">{showHint ? 'پنهان' : 'راهنما'}</button> : null}
      </div>
      {showHint && !revealed && picked.length === 0 && tokens.length ? <p className="en mt-2 text-center text-xs text-[var(--fg-subtle)]" dir="ltr">Starts with: “{tokens[0]}”</p> : null}

      {/* Answer tray */}
      <div dir="ltr" className={cn('mt-6 flex min-h-[64px] flex-wrap content-start items-center gap-2 rounded-2xl border-2 border-dashed bg-[var(--bg-soft)] p-3', revealed && 'border-solid', revealed && (verdict.correct ? 'border-accent-500' : 'border-rose-400'))}>
        {picked.length === 0 ? <span className="px-2 text-xs text-[var(--fg-subtle)]">Words appear here…</span> : picked.map((i) => (
          <button key={i} onClick={() => unpick(i)} disabled={answered || revealed} className="en rounded-xl border border-brand-300 bg-brand-500/10 px-3 py-2 text-sm font-bold text-brand-700 transition hover:bg-brand-500/20 dark:text-brand-200">
            {tokens[i]}
          </button>
        ))}
      </div>

      {/* Token bank */}
      {!revealed ? (
        <div dir="ltr" className="mt-4 flex flex-wrap justify-center gap-2">
          {remaining.map(({ t, i }) => (
            <button key={i} onClick={() => pick(i)} disabled={answered && !revealed} className="en rounded-xl border-2 bg-[var(--bg-card)] px-3.5 py-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft">
              {t}
            </button>
          ))}
        </div>
      ) : null}

      {!revealed ? (
        <button onClick={check} disabled={picked.length === 0} className="btn-primary mx-auto mt-6 flex px-8">بررسی <Check className="h-4 w-4" /></button>
      ) : (
        <>
          <Explanation text={explanationFa} correct={verdict.correct} />
          {!verdict.correct && verdict.correctTokens.length ? (
            <p className="en mt-3 rounded-xl bg-accent-500/10 p-3 text-center text-sm font-bold text-accent-700 dark:text-accent-300" dir="ltr">{verdict.correctTokens.join(' ')}</p>
          ) : null}
        </>
      )}
    </div>
  );
}

// ─────────────────────────── Grammar note ───────────────────────────
function GrammarNoteSection({ payload, onNext }: { payload: Record<string, unknown>; onNext: () => void }) {
  const titleFa = String(payload.titleFa || '');
  const titleEn = String(payload.titleEn || '');
  const summaryFa = String(payload.summaryFa || '');
  const rules = (payload.rules as string[]) || [];
  const examples = (payload.examples as Array<{ en: string; fa: string }>) || [];
  const commonErrors = (payload.commonErrors as Array<{ wrong: string; right: string; whyFa: string }>) || [];

  return (
    <div className="card p-5 sm:p-7">
      <div className="flex items-center gap-2 text-xs font-semibold text-violet-500"><Lightbulb className="h-4 w-4" /> کشف گرامر — الگو را خودت پیدا کن</div>
      <h2 className="mt-2 text-xl font-black">{titleFa}</h2>
      <p className="en mt-0.5 text-xs text-[var(--fg-muted)]" dir="ltr">{titleEn}</p>
      {summaryFa ? <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">{summaryFa}</p> : null}

      <div className="mt-5 space-y-2">
        {rules.map((r, i) => (
          <div key={i} className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-soft)] p-3 text-sm leading-6">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-violet-500/15 text-[10px] font-bold text-violet-600">{toPersianDigits(i + 1)}</span>
            <span>{r}</span>
          </div>
        ))}
      </div>

      {examples.length ? (
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold text-[var(--fg-muted)]">مثال‌ها</p>
          <div className="space-y-2">
            {examples.map((ex, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl border bg-[var(--bg-card)] p-3">
                <div className="min-w-0">
                  <p className="en-block text-sm font-semibold" dir="ltr">{ex.en}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                    {ex.fa}
                    {ex.fa ? <SpeakMeaningButton meaningFa={ex.fa} size="sm" /> : null}
                  </p>
                </div>
                <SpeakButton text={ex.en} size="sm" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {commonErrors.length ? (
        <div className="mt-5 rounded-2xl border border-rose-500/20 bg-rose-500/[.04] p-4">
          <p className="mb-2 text-xs font-bold text-rose-600 dark:text-rose-400">⚠️ خطای رایج فارسی‌زبان‌ها</p>
          <div className="space-y-2.5">
            {commonErrors.map((e, i) => (
              <div key={i} className="text-xs leading-6">
                <p className="en-block text-rose-500 line-through" dir="ltr">{e.wrong}</p>
                <p className="en-block font-semibold text-accent-700 dark:text-accent-300" dir="ltr">✓ {e.right}</p>
                <p className="mt-0.5 text-[var(--fg-muted)]">{e.whyFa}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <button onClick={onNext} className="btn-primary mt-6 w-full">فهمیدم، ادامه <ArrowLeft className="h-4 w-4" /></button>
    </div>
  );
}

// ─────────────────────────── Fill blank ───────────────────────────
function FillBlankSection({ payload, answered, onAnswer, onNext }: {
  payload: Record<string, unknown>; answered: boolean; onAnswer: (answer: ChoiceAnswer) => Promise<AnswerResult>; onNext: () => void;
}) {
  const sentence = String(payload.sentence || '');
  const options = (payload.options as string[]) || [];
  const explanationFa = String(payload.explanationFa || '');
  const [selected, setSelected] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctIndex: number } | null>(null);

  const choose = async (i: number) => {
    if (answered || selected !== null) return;
    setSelected(i);
    const res = await onAnswer({ kind: 'choice', index: i });
    const correct = res ? res.correct : false;
    setVerdict({ correct, correctIndex: typeof res?.correctIndex === 'number' ? res.correctIndex : -1 });
  };

  const parts = sentence.split('___');
  const revealed = verdict !== null;

  return (
    <div className="card p-5 sm:p-7">
      <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{String(payload.promptFa || 'گزینهٔ درست را انتخاب کن.')}</p>
      <div className="mt-5 rounded-2xl bg-[var(--bg-soft)] p-5 text-center">
        <p className="en text-lg font-bold leading-relaxed sm:text-xl" dir="ltr">
          {parts[0]}
          <span className={cn('mx-1 inline-block min-w-[70px] rounded-lg border-b-4 px-2 pb-0.5 text-center', revealed ? (verdict.correct ? 'border-accent-500 text-accent-600' : 'border-rose-500 text-rose-600') : 'border-brand-400 text-brand-500')}>
            {revealed || selected !== null ? (selected !== null ? options[selected] : '___') : '___'}
          </span>
          {parts[1] || ''}
        </p>
      </div>
      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {options.map((opt, i) => {
          const isCorrect = revealed && i === verdict.correctIndex;
          const isSel = selected === i;
          return (
            <button
              key={`${opt}-${i}`}
              onClick={() => choose(i)}
              disabled={answered || revealed}
              className={cn(
                'en rounded-xl border-2 px-4 py-3 text-sm font-bold transition-all',
                !revealed && 'hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft',
                revealed && isCorrect && 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300',
                revealed && isSel && !isCorrect && 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400',
                !revealed && isSel && 'border-brand-500',
              )}
              dir="ltr"
            >
              {opt}
            </button>
          );
        })}
      </div>
      {revealed ? <Explanation text={explanationFa} correct={verdict.correct} /> : null}
    </div>
  );
}

// ─────────────────────────── Dialogue ───────────────────────────
function DialogueSection({ payload, onNext }: { payload: Record<string, unknown>; onNext: () => void }) {
  const lines = (payload.lines as Array<{ speaker: string; en: string; fa: string }>) || [];
  const titleFa = String(payload.titleFa || 'گفتگوی نمونه');
  const tipFa = String(payload.tipFa || '');
  const [showFa, setShowFa] = useState(true);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);

  const playAll = async (from = 0) => {
    for (let i = from; i < lines.length; i++) {
      setPlayingIdx(i);
      await new Promise<void>((resolve) => {
        speak(lines[i].en, { rate: 0.9, onEnd: () => resolve() });
        // safety timeout in case onEnd doesn't fire
        setTimeout(resolve, Math.max(2500, lines[i].en.length * 90));
      });
    }
    setPlayingIdx(null);
  };

  return (
    <div className="card p-5 sm:p-7">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold"><Volume2 className="h-4 w-4 text-accent-500" /> {titleFa}</h2>
        <button onClick={() => playAll(0)} className="btn-soft btn-sm"><Play className="h-3.5 w-3.5" /> پخش کل گفتگو</button>
      </div>
      {tipFa ? <p className="mt-2 text-xs text-[var(--fg-muted)]">💡 {tipFa}</p> : null}
      <div className="mt-4 space-y-3">
        {lines.map((l, i) => (
          <div key={i} className={cn('rounded-2xl border p-3.5 transition-all', playingIdx === i ? 'border-brand-400 bg-brand-500/10 shadow-soft' : 'bg-[var(--bg-soft)]')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300">{l.speaker}</p>
                <p className="en mt-1 text-sm font-semibold leading-relaxed sm:text-base" dir="ltr">{l.en}</p>
                {showFa ? (
                  <p className="mt-1 flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                    {l.fa}
                    {l.fa ? <SpeakMeaningButton meaningFa={l.fa} size="sm" /> : null}
                  </p>
                ) : null}
              </div>
              <SpeakButton text={l.en} size="sm" rate={0.9} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button onClick={() => setShowFa((s) => !s)} className="btn-ghost btn-sm text-xs">{showFa ? 'پنهان کردن ترجمه' : 'نمایش ترجمه'}</button>
        <button onClick={onNext} className="btn-primary flex-1">ادامه <ArrowLeft className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

// ─────────────────────────── Speak ───────────────────────────
function SpeakSection({ payload, answered, onResult, onNext }: {
  payload: Record<string, unknown>; answered: boolean; onResult: (score: number, transcript: string) => Promise<number | null>; onNext: () => void;
}) {
  const text = String(payload.text || '');
  const translationFa = String(payload.translationFa || '');
  const tipFa = String(payload.tipFa || '');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [err, setErr] = useState('');
  const [doneLocal, setDoneLocal] = useState(false);
  const [selfScore, setSelfScore] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const recRef = useRef<ReturnType<typeof createRecognizer>>(null);
  const supported = typeof window !== 'undefined' && recognitionSupported();

  const startListening = () => {
    setErr('');
    setTranscript('');
    const rec = createRecognizer({
      onInterim: (t) => setTranscript(t),
      onFinal: (t) => {
        setTranscript(t);
        finish(t);
      },
      onError: (code) => {
        setErr(speechErrorMessage(code));
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) {
      setErr('مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند. می‌توانی با صدای بلند تکرار کنی و خودت را ارزیابی کنی.');
      return;
    }
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopListening = () => {
    recRef.current?.stop();
    setListening(false);
  };

  const finish = (spoken: string) => {
    setDoneLocal(true);
    setPending(true);
    // The server re-scores the transcript against the target sentence.
    void onResult(0, spoken).then((serverScore) => {
      setPending(false);
      setSelfScore(typeof serverScore === 'number' ? serverScore : 0);
    });
  };

  return (
    <div className="card p-5 sm:p-7">
      <div className="flex items-center gap-2 text-xs font-semibold text-accent-600 dark:text-accent-400"><Mic className="h-4 w-4" /> حالا نوبت توست — با صدای بلند بگو</div>
      <div className="mt-4 rounded-2xl bg-[var(--bg-soft)] p-5 text-center">
        <p className="en text-lg font-bold leading-relaxed sm:text-xl" dir="ltr">{text}</p>
        <p className="mt-2 flex items-center justify-center gap-2 text-xs text-[var(--fg-muted)]">
          {translationFa}
          {translationFa ? <SpeakMeaningButton meaningFa={translationFa} size="sm" /> : null}
        </p>
        <div className="mt-3 flex justify-center"><SpeakButton text={text} size="sm" variant="soft" label="اول گوش بده" rate={0.9} /></div>
      </div>
      {tipFa ? <p className="mt-3 text-xs text-[var(--fg-muted)]">💡 {tipFa}</p> : null}

      {!supported ? (
        <div className="mt-4 rounded-xl bg-amber-500/10 p-3 text-xs leading-6 text-amber-700 dark:text-amber-300">
          مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند (Chrome یا Edge توصیه می‌شود). جمله را با صدای بلند تکرار کن و بعد خودت را ارزیابی کن.
        </div>
      ) : null}

      <div className="mt-6 flex flex-col items-center gap-3">
        {!doneLocal && supported ? (
          <>
            <button
              onClick={listening ? stopListening : startListening}
              className={cn('relative grid h-20 w-20 place-items-center rounded-full text-white shadow-lg transition active:scale-95', listening ? 'bg-rose-500' : 'bg-accent-500 hover:bg-accent-400')}
            >
              {listening ? <Square className="h-7 w-7" /> : <Mic className="h-8 w-8" />}
              {listening ? <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-rose-500/50" /> : null}
            </button>
            <p className="text-xs font-semibold text-[var(--fg-muted)]">{listening ? 'در حال شنیدن… واضح صحبت کن' : 'برای ضبط کلیک کن'}</p>
            {transcript ? <p className="en rounded-xl bg-[var(--bg-soft)] px-4 py-2 text-sm" dir="ltr">{transcript}</p> : null}
          </>
        ) : null}
        {err ? <p className="max-w-sm text-center text-xs leading-6 text-rose-500">{err}</p> : null}

        {doneLocal ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md rounded-2xl border p-4 text-center">
            <p className="text-xs text-[var(--fg-muted)]">نتیجهٔ گفتار تو</p>
            {pending || selfScore === null ? (
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-[var(--fg-muted)]"><Spinner className="h-4 w-4" /> در حال ارزیابی روی سرور…</div>
            ) : (
              <>
                <p className="mt-1 text-3xl font-black" style={{ color: scoreColor(selfScore) }}>{toPersianDigits(selfScore)}٪</p>
                {transcript ? <p className="en mt-1.5 text-xs text-[var(--fg-muted)]" dir="ltr">شنیده شد: “{transcript}”</p> : null}
                <p className="mt-2 text-xs leading-6 text-[var(--fg-muted)]">
                  {selfScore >= 80 ? 'فوق‌العاده! تلفظ جملهٔ فارسی‌زبان‌پسند دقیقی داشتی.' : selfScore >= 50 ? 'خوب بود! جمله را یک بار دیگر با سرعت کمتر تکرار کن.' : 'نگران نباش — دوباره گوش بده و آهسته‌تر تکرار کن.'}
                </p>
              </>
            )}
          </motion.div>
        ) : null}
      </div>

      {!doneLocal ? (
        <button onClick={() => { setSelfScore(0); setDoneLocal(true); void onResult(0, ''); }} className="mx-auto mt-5 block text-[11px] text-[var(--fg-subtle)] underline">
          نمی‌توانم ضبط کنم — رد کردن این بخش
        </button>
      ) : (
        <button onClick={onNext} disabled={pending} className="btn-primary mt-6 w-full">ادامه <ArrowLeft className="h-4 w-4" /></button>
      )}
    </div>
  );
}

// ─────────────────────────── Shared explanation ───────────────────────────
function Explanation({ text, correct }: { text: string; correct: boolean }) {
  if (!text) return null;
  return (
    <div className={cn('mt-4 flex items-start gap-2 rounded-xl p-3 text-xs leading-6', correct ? 'bg-accent-500/10 text-accent-800 dark:text-accent-300' : 'bg-brand-500/10 text-brand-800 dark:text-brand-200')}>
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
