'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Target, Play, Volume2, Mic, Square, Check, ArrowLeft, ArrowRight, Sparkles, Trophy, Clock, Lightbulb, RefreshCw, Info, ChevronLeft, GraduationCap,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { ProgressBar, ProgressRing, Spinner, LevelBadge } from '@/components/ui';
import { DynIcon } from '@/components/icons';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';
import {
  PLACEMENT_QUESTIONS, PLACEMENT_STAGES, type PlacementQuestion, type PlacementStage,
} from '@/content/placement';
import { speak, stopSpeaking, createRecognizer, recognitionSupported, speechErrorMessage } from '@/lib/speech';
import { normalizeSentence, scoreColor } from '@/lib/client-utils';

interface PlacementResultData {
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  skillScores: Record<string, number>;
  accuracy: number; answered: number; total: number;
  strengthsFa: string[]; focusFa: string[]; recommendedCourse: string; summaryFa: string;
}
interface StatusResponse {
  hasResult: boolean; inProgress: boolean; sessionId?: string; result?: PlacementResultData | null; completedAt?: string | null;
}
interface SubmitResponse {
  sessionId: string; result: PlacementResultData;
  activity: { xpAwarded: number; totalXp: number; streak: number } | null;
}

interface AnswerState { answerIndex?: number; text?: string; score?: number }

const SKILL_FA: Record<string, string> = { vocab: 'واژگان', grammar: 'گرامر', reading: 'درک مطلب', listening: 'شنیداری', speaking: 'مکالمه', pronunciation: 'تلفظ', writing: 'نوشتاری' };

type View = 'loading' | 'intro' | 'test' | 'result';

export default function PlacementPage() {
  const { success, error: toastError, info } = useToast();
  const [view, setView] = useState<View>('loading');
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [stageIdx, setStageIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [result, setResult] = useState<{ result: PlacementResultData; activity: SubmitResponse['activity'] } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [micErr, setMicErr] = useState('');
  const recRef = useRef<ReturnType<typeof createRecognizer>>(null);

  useEffect(() => {
    apiGet<StatusResponse>('/api/placement/status')
      .then((d) => { setStatus(d); setView('intro'); if (d.hasResult && d.result) setResult({ result: d.result, activity: null }); })
      .catch(() => setView('intro'));
  }, []);

  useEffect(() => () => { stopSpeaking(); recRef.current?.abort(); }, []);

  const stage: { id: PlacementStage; titleFa: string; descriptionFa: string; icon: string; minutes: number } = PLACEMENT_STAGES[stageIdx];
  const stageQuestions = useMemo(() => PLACEMENT_QUESTIONS.filter((q) => q.stage === stage?.id), [stage?.id]);
  const question: PlacementQuestion | undefined = stageQuestions[qIdx];

  useEffect(() => {
    if (view === 'test' && question) {
      setMicErr('');
      setInterim('');
      if (question.kind === 'listen' && question.audioText) {
        const t = setTimeout(() => speak(question.audioText as string, { rate: 0.82 }), 400);
        return () => clearTimeout(t);
      }
    }
  }, [view, question]);

  const startTest = async () => {
    setStarting(true);
    try {
      const d = await apiPost<{ sessionId: string; resumed: boolean }>('/api/placement/start');
      setSessionId(d.sessionId);
      setStageIdx(0);
      setQIdx(0);
      setAnswers({});
      setResult(null);
      setView('test');
      if (d.resumed) info('آزمون قبلی ادامه پیدا کرد', 'از اول شروع می‌کنی — نگران نباش، همه‌چیز تازه ثبت می‌شود.');
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setStarting(false);
    }
  };

  const setAnswer = useCallback((qid: string, patch: Partial<AnswerState>) => {
    setAnswers((prev) => ({ ...prev, [qid]: { ...prev[qid], ...patch } }));
  }, []);

  const submitAll = async (finalAnswers: Record<string, AnswerState>) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = PLACEMENT_QUESTIONS.map((q) => {
        const a = finalAnswers[q.id] || {};
        return { questionId: q.id, answerIndex: a.answerIndex, text: a.text, score: a.score };
      });
      const res = await apiPost<SubmitResponse>('/api/placement/submit', { sessionId, answers: payload });
      setResult({ result: res.result, activity: res.activity });
      setView('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      success('آزمون تمام شد! 🎯', `سطح تو: ${res.result.level} — ${res.result.summaryFa}`);
    } catch (e) {
      toastError('خطا در ثبت آزمون', e instanceof Error ? e.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  const goNext = () => {
    stopSpeaking();
    recRef.current?.abort();
    setListening(false);
    // next question in stage
    if (qIdx < stageQuestions.length - 1) {
      setQIdx((i) => i + 1);
      return;
    }
    // next stage
    if (stageIdx < PLACEMENT_STAGES.length - 1) {
      setStageIdx((i) => i + 1);
      setQIdx(0);
      return;
    }
    submitAll(answers);
  };

  const goPrev = () => {
    stopSpeaking();
    if (qIdx > 0) { setQIdx((i) => i - 1); return; }
    if (stageIdx > 0) {
      const prevStage = PLACEMENT_STAGES[stageIdx - 1];
      const prevQs = PLACEMENT_QUESTIONS.filter((q) => q.stage === prevStage.id);
      setStageIdx((i) => i - 1);
      setQIdx(Math.max(0, prevQs.length - 1));
    }
  };

  const toggleMic = () => {
    if (!question) return;
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    if (!recognitionSupported()) { setMicErr('مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند. می‌توانی این سؤال را رد کنی.'); return; }
    stopSpeaking();
    setMicErr('');
    setInterim('');
    const rec = createRecognizer({
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        setInterim('');
        setListening(false);
        if (t.trim()) setAnswer(question.id, { text: t.trim() });
        else setMicErr('صدایی شنیده نشد. دوباره تلاش کن.');
      },
      onError: (code) => { setMicErr(speechErrorMessage(code)); setListening(false); setInterim(''); },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  // ───────────── Loading ─────────────
  if (view === 'loading') return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  // ───────────── Result ─────────────
  if (view === 'result' && result) {
    const r = result.result;
    const meta = CEFR_META[r.level as Cefr];
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
          <div className="relative bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 px-6 pb-10 pt-8 text-white">
            <div className="absolute -left-10 -top-14 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
            <Sparkles className="relative mx-auto h-9 w-9 text-gold-400" />
            <p className="relative mt-2 text-sm text-white/80">نتیجهٔ آزمون تعیین سطح</p>
            <div className="relative mt-3 inline-flex items-center gap-4 rounded-3xl bg-white/15 px-8 py-4 backdrop-blur">
              <span className="en text-6xl font-black leading-none">{r.level}</span>
              <div className="text-right">
                <p className="text-lg font-bold">{meta.fa}</p>
                <p className="text-xs text-white/80">{meta.en}</p>
              </div>
            </div>
            <p className="relative mx-auto mt-4 max-w-lg text-sm leading-7 text-white/90">{r.summaryFa}</p>
            <div className="relative mt-3 flex flex-wrap justify-center gap-2 text-xs">
              <span className="rounded-full bg-white/15 px-3 py-1">دقت: {toPersianDigits(Math.round(r.accuracy))}٪</span>
              <span className="rounded-full bg-white/15 px-3 py-1">{toPersianDigits(r.answered)} از {toPersianDigits(r.total)} سؤال</span>
              {result.activity ? <span className="rounded-full bg-white/15 px-3 py-1">+{toPersianDigits(result.activity.xpAwarded)} XP</span> : null}
              {status?.completedAt ? <span className="rounded-full bg-white/15 px-3 py-1">{timeAgoFa(status.completedAt)}</span> : null}
            </div>
          </div>

          <div className="grid gap-4 p-5 text-right sm:p-6 md:grid-cols-2">
            <div>
              <p className="mb-3 text-sm font-bold text-accent-600 dark:text-accent-400">✅ نقاط قوت تو</p>
              <ul className="space-y-2 text-xs leading-6">
                {r.strengthsFa.map((s, i) => <li key={i} className="rounded-xl bg-accent-500/[.07] p-2.5">{s}</li>)}
                {r.strengthsFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
              </ul>
            </div>
            <div>
              <p className="mb-3 text-sm font-bold text-amber-600 dark:text-amber-400">🎯 تمرکز بعدی تو</p>
              <ul className="space-y-2 text-xs leading-6">
                {r.focusFa.map((s, i) => <li key={i} className="rounded-xl bg-amber-500/[.07] p-2.5">{s}</li>)}
                {r.focusFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
              </ul>
            </div>
          </div>

          <div className="px-5 pb-6 text-right sm:px-6">
            <p className="mb-3 text-sm font-bold">مهارت‌های تو بر اساس این آزمون</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(r.skillScores).filter(([k]) => SKILL_FA[k]).map(([skill, score]) => (
                <div key={skill} className="rounded-xl bg-[var(--bg-soft)] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold">{SKILL_FA[skill]}</span>
                    <span className="font-bold" style={{ color: scoreColor(score) }}>{toPersianDigits(Math.round(score))}٪</span>
                  </div>
                  <ProgressBar value={score} className="h-1.5" color={`linear-gradient(90deg, ${scoreColor(score)}, ${scoreColor(score)}aa)`} />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-2 border-t p-4 sm:grid-cols-3">
            <Link href="/dashboard" className="btn-primary"><GraduationCap className="h-4 w-4" /> شروع یادگیری در داشبورد</Link>
            <Link href={`/courses`} className="btn-ghost">دورهٔ پیشنهادی: {r.recommendedCourse}</Link>
            <button onClick={() => { setView('intro'); setResult(result); }} className="btn-soft"><RefreshCw className="h-4 w-4" /> آزمون دوباره</button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ───────────── Intro ─────────────
  if (view === 'intro') {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="card overflow-hidden">
          <div className="relative bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 p-7 text-white sm:p-9">
            <div className="absolute -left-10 -top-14 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold"><Target className="h-3.5 w-3.5" /> آزمون تعیین سطح هوشمند</span>
              <h1 className="mt-3 text-2xl font-black sm:text-3xl">سطح واقعی انگلیسی‌ات را در ۷ مرحله کشف کن</h1>
              <p className="mt-2 max-w-xl text-sm leading-7 text-white/85">
                واژگان، گرامر، درک مطلب، شنیداری، مکالمه، تلفظ و ساخت جمله را می‌سنجیم و سطح CEFR تو (A1 تا C2)،
                پروفایل مهارتی و برنامهٔ یادگیری شخصی‌ات را می‌سازیم. پاسخ‌ها تعیین می‌کنند برنامهٔ روزانه‌ات از کجا شروع شود.
                این نتیجه سطح پایهٔ توست؛ ارتقای سطح‌های بعدی فقط با تمرین واقعی و تسلط بر مهارت‌ها به‌صورت خودکار انجام می‌شود.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1"><Clock className="h-3.5 w-3.5" /> حدود ۱۰ دقیقه</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1">{toPersianDigits(PLACEMENT_QUESTIONS.length)} سؤال</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1">۷ مهارت</span>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {status?.hasResult && result ? (
              <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-brand-500/25 bg-brand-500/[.06] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <LevelBadge level={result.result.level} className="!px-3 !py-1.5 !text-sm" />
                  <div>
                    <p className="text-sm font-bold">آخرین نتیجهٔ تو: سطح {result.result.level} ({CEFR_META[result.result.level as Cefr]?.fa})</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">{status.completedAt ? timeAgoFa(status.completedAt) : ''} · دقت {toPersianDigits(Math.round(result.result.accuracy))}٪</p>
                  </div>
                </div>
                <button onClick={() => setView('result')} className="btn-soft btn-sm">مشاهدهٔ گزارش کامل</button>
              </div>
            ) : null}

            <h2 className="mb-3 text-sm font-bold">مراحل آزمون</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {PLACEMENT_STAGES.map((s, i) => (
                <div key={s.id} className="flex items-center gap-3 rounded-xl bg-[var(--bg-soft)] p-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><DynIcon name={s.icon} className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{toPersianDigits(i + 1)}. {s.titleFa}</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">{s.descriptionFa}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-500/10 p-3 text-[11px] leading-6 text-amber-700 dark:text-amber-300">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
              <span>صادقانه پاسخ بده — هدف پیدا کردن سطح واقعی است تا برنامه دقیقاً از نقطهٔ درست شروع شود. اگر سؤالی را نمی‌دانی، رد کن؛ نمرهٔ منفی ندارد.</span>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button onClick={startTest} disabled={starting} className="btn-primary flex-1 text-base">
                {starting ? <Spinner className="h-5 w-5" /> : <Play className="h-5 w-5" />} {status?.hasResult ? 'شروع آزمون جدید' : 'شروع آزمون تعیین سطح'}
              </button>
              <Link href="/dashboard" className="btn-ghost">فعلاً نه، بازگشت به داشبورد</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ───────────── Test ─────────────
  if (!question) return null;
  const ans = answers[question.id] || {};
  const totalQ = PLACEMENT_QUESTIONS.length;
  const globalIndex = PLACEMENT_QUESTIONS.findIndex((q) => q.id === question.id);
  const overallPct = ((globalIndex + 1) / totalQ) * 100;
  const isLast = globalIndex === totalQ - 1;
  const isSpeakStage = question.stage === 'pronunciation';
  const isConversation = question.stage === 'conversation';
  const canContinue = isSpeakStage ? true : question.kind === 'build' ? Boolean(ans.text && ans.text.trim()) : question.kind === 'listen' || question.kind === 'mcq' || question.kind === 'reading' ? ans.answerIndex !== undefined || isConversation : true;

  const tokens = question.tokens || [];
  const pickedTokens: string[] = ans.text ? ans.text.split(' ') : [];

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <button onClick={() => { if (confirm('آزمون ناتمام می‌ماند. خارج می‌شوی؟')) { setView('intro'); stopSpeaking(); } }} className="btn-ghost btn-sm"><ChevronLeft className="h-4 w-4 rotate-180" /> خروج</button>
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--fg-muted)]">
          <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300"><DynIcon name={stage.icon} className="h-3 w-3" /> {toPersianDigits(stageIdx + 1)}/{toPersianDigits(PLACEMENT_STAGES.length)} {stage.titleFa}</span>
          <span>سؤال {toPersianDigits(globalIndex + 1)} از {toPersianDigits(totalQ)}</span>
        </div>
      </div>
      <div className="mb-4 flex items-center gap-3">
        <ProgressBar value={overallPct} className="h-2.5" />
        <span className="shrink-0 text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(Math.round(overallPct))}٪</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={question.id} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }}>
          <div className="card p-5 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <span className="en badge px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: CEFR_META[question.cefr].color }}>{question.cefr}</span>
              <span className="text-[11px] text-[var(--fg-muted)]">{stage.titleFa}</span>
            </div>

            {/* Reading passage */}
            {question.passage ? (
              <div className="mt-4 rounded-2xl bg-[var(--bg-soft)] p-4">
                <p className="en-block text-sm leading-8" dir="ltr">{question.passage}</p>
                <div className="mt-2 flex justify-end"><button onClick={() => speak(question.passage as string, { rate: 0.88 })} className="btn-soft btn-sm"><Volume2 className="h-3.5 w-3.5" /> پخش متن</button></div>
              </div>
            ) : null}

            {/* Prompt */}
            {question.kind === 'listen' ? (
              <div className="mt-5 flex flex-col items-center gap-3">
                <p className="text-center text-xs font-semibold text-[var(--fg-muted)]">{question.prompt}</p>
                <button onClick={() => speak(question.audioText as string, { rate: 0.82 })} className="relative grid h-20 w-20 place-items-center rounded-full bg-brand-600 text-white shadow-glow transition hover:bg-brand-500 active:scale-95">
                  <Volume2 className="h-8 w-8" />
                  <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-brand-500/40" />
                </button>
                <p className="text-[11px] text-[var(--fg-muted)]">می‌توانی چند بار گوش بدهی</p>
              </div>
            ) : isSpeakStage ? (
              <div className="mt-5 text-center">
                <p className="text-xs font-semibold text-[var(--fg-muted)]">{question.promptFa}</p>
                {question.prompt === question.answer || question.answer ? (
                  <p className="en mt-3 text-xl font-bold leading-relaxed sm:text-2xl" dir="ltr">“{question.answer || question.prompt}”</p>
                ) : (
                  <p className="en mt-3 text-lg font-bold leading-relaxed" dir="ltr">{question.prompt}</p>
                )}
                <div className="mt-3 flex justify-center"><button onClick={() => speak(question.answer || question.prompt, { rate: 0.8 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> گوش بده</button></div>
              </div>
            ) : (
              <div className="mt-4 text-center">
                <p className="en text-lg font-bold leading-relaxed sm:text-xl" dir="ltr">{question.prompt}</p>
                {question.promptFa ? <p className="mt-1.5 text-xs text-[var(--fg-muted)]">{question.promptFa}</p> : null}
              </div>
            )}

            {/* Answer UI */}
            {isSpeakStage ? (
              <div className="mt-5 flex flex-col items-center gap-3">
                <button onClick={toggleMic} className={cn('relative grid h-20 w-20 place-items-center rounded-full text-white shadow-lg transition active:scale-95', listening ? 'bg-rose-500' : 'bg-accent-500 hover:bg-accent-400')}>
                  {listening ? <Square className="h-7 w-7" /> : <Mic className="h-8 w-8" />}
                  {listening ? <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-rose-500/40" /> : null}
                </button>
                <p className="text-xs font-semibold text-[var(--fg-muted)]">{listening ? 'در حال شنیدن… جمله را واضح بخوان' : ans.text ? 'دوباره می‌توانی ضبط کنی' : 'برای ضبط کلیک کن و جمله را بخوان'}</p>
                {interim ? <p className="en-block rounded-xl bg-[var(--bg-soft)] px-4 py-2 text-sm" dir="ltr">{interim}…</p> : null}
                {ans.text ? (
                  <div className="w-full max-w-md rounded-xl border border-accent-500/40 bg-accent-500/10 p-3 text-center">
                    <p className="text-[11px] font-bold text-accent-700 dark:text-accent-300">✓ شنیده شد و ثبت شد</p>
                    <p className="en-block mt-1 text-sm" dir="ltr">“{ans.text}”</p>
                  </div>
                ) : null}
                {micErr ? <p className="max-w-sm text-center text-xs leading-6 text-amber-600 dark:text-amber-400">{micErr}</p> : null}
                {!recognitionSupported() ? <p className="max-w-sm text-center text-[11px] leading-5 text-[var(--fg-subtle)]">این بخش اختیاری است؛ اگر مرورگرت تشخیص گفتار ندارد، رد کن.</p> : null}
              </div>
            ) : isConversation ? (
              <div className="mt-5">
                <textarea
                  value={ans.text || ''}
                  onChange={(e) => setAnswer(question.id, { text: e.target.value })}
                  rows={4}
                  dir="ltr"
                  className="input en-block resize-none leading-8"
                  placeholder="Write your answer in English…"
                />
                <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fg-muted)]">
                  <span>{(ans.text || '').split(/\s+/).filter(Boolean).length} کلمه نوشته‌ای</span>
                  <button onClick={() => setAnswer(question.id, { text: '' })} className="text-[var(--fg-subtle)] underline">پاک کردن</button>
                </div>
              </div>
            ) : question.kind === 'build' ? (
              <div className="mt-5">
                <div dir="ltr" className="flex min-h-[60px] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed bg-[var(--bg-soft)] p-3">
                  {pickedTokens.length === 0 ? <span className="en px-1 text-xs text-[var(--fg-subtle)]">Tap the words in the correct order…</span> : pickedTokens.map((t, i) => (
                    <button key={`${t}-${i}`} onClick={() => { const arr = pickedTokens.filter((_, x) => x !== i); setAnswer(question.id, { text: arr.join(' ') }); }} className="en rounded-xl border border-brand-300 bg-brand-500/10 px-3 py-1.5 text-sm font-bold text-brand-700 dark:text-brand-200">
                      {t}
                    </button>
                  ))}
                </div>
                <div dir="ltr" className="mt-3 flex flex-wrap justify-center gap-2">
                  {tokens.map((t, i) => {
                    const usedCount = pickedTokens.filter((p) => p === t).length;
                    const totalCount = tokens.filter((x) => x === t).length;
                    const remaining = usedCount < totalCount;
                    if (!remaining) return null;
                    return (
                      <button key={`${t}-${i}`} onClick={() => setAnswer(question.id, { text: [...pickedTokens, t].join(' ') })} className="en rounded-xl border-2 bg-[var(--bg-card)] px-3.5 py-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:border-brand-400">
                        {t}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-center text-[11px] text-[var(--fg-muted)]">ترتیب درست واژه‌ها را بزن؛ با کلیک روی هر واژه در کادر بالا آن را برمی‌گردانی.</p>
              </div>
            ) : (
              <div className={cn('mt-5 grid gap-2.5', (question.options || []).every((o) => o.length > 24) ? 'grid-cols-1' : 'sm:grid-cols-2')}>
                {(question.options || []).map((opt, i) => {
                  const isSel = ans.answerIndex === i;
                  const rtl = /[\u0600-\u06FF]/.test(opt);
                  return (
                    <button
                      key={`${opt}-${i}`}
                      onClick={() => setAnswer(question.id, { answerIndex: i })}
                      className={cn('rounded-2xl border-2 px-4 py-3.5 text-sm font-bold transition-all', isSel ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-200' : 'bg-[var(--bg-card)] hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft')}
                      dir={rtl ? 'rtl' : 'ltr'}
                    >
                      <span className={cn('flex items-center justify-between gap-2', rtl ? '' : 'en')}>
                        <span>{opt}</span>
                        {isSel ? <Check className="h-4 w-4 shrink-0 text-brand-500" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Nav */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button onClick={goPrev} disabled={stageIdx === 0 && qIdx === 0} className="btn-ghost"><ArrowRight className="h-4 w-4" /> قبلی</button>
        <div className="flex items-center gap-2">
          {isSpeakStage && !ans.text ? (
            <button onClick={goNext} className="btn-ghost btn-sm text-[11px]">رد کردن این سؤال</button>
          ) : null}
          <button onClick={goNext} disabled={!canContinue || submitting} className="btn-primary px-7">
            {submitting ? <Spinner className="h-4 w-4" /> : isLast ? <Check className="h-4 w-4" /> : null}
            {isLast ? 'پایان آزمون و دیدن نتیجه' : qIdx === stageQuestions.length - 1 ? `مرحلهٔ بعد: ${PLACEMENT_STAGES[stageIdx + 1]?.titleFa || ''}` : 'سؤال بعدی'} {!isLast ? <ArrowLeft className="h-4 w-4" /> : null}
          </button>
        </div>
      </div>

      {submitting ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 backdrop-blur-sm">
          <div className="card flex items-center gap-3 p-6"><Spinner className="text-brand-500" /><span className="text-sm font-bold">در حال تحلیل پاسخ‌ها و ساخت پروفایل یادگیری…</span></div>
        </div>
      ) : null}
    </div>
  );
}
