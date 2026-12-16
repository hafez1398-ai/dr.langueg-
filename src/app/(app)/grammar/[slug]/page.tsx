'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, XCircle, Lightbulb, ArrowLeft, RotateCcw, GraduationCap, ListChecks, Trophy, Info } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { ProgressBar, Spinner, LevelBadge } from '@/components/ui';
import { BackLink } from '@/components/app-shell';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface Topic {
  id: number; slug: string; titleEn: string; titleFa: string; cefr: string; category: string; summaryFa: string; explanationFa: string;
  rules: string[]; examples: Array<{ en: string; fa: string }>; commonErrors: Array<{ wrong: string; right: string; whyFa: string }>;
}
interface Question { id: number; prompt: string; promptFa: string; options: string[] }
interface DetailResponse { topic: Topic; questions: Question[]; progress: { mastery: number; attempts: number; correct: number; status: string } }
interface SubmitResponse {
  total: number; correct: number; score: number; mastery: number; status: string;
  details: Array<{ questionId: number; correct: boolean; correctIndex: number; explanationFa: string }>;
  activity: { xpAwarded: number; totalXp: number; streak: number } | null;
}

export default function GrammarTopicPage() {
  const params = useParams<{ slug: string }>();
  const { success, error: toastError } = useToast();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    apiGet<DetailResponse>(`/api/grammar/${params.slug}`).then(setData).catch((e) => setError(e instanceof Error ? e.message : 'خطا در بارگذاری'));
  }, [params.slug]);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!data || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiPost<SubmitResponse>(`/api/grammar/${params.slug}/submit`, {
        answers: Object.entries(answers).map(([questionId, answerIndex]) => ({ questionId: Number(questionId), answerIndex })),
      });
      setResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (res.score >= 60) success(`آفرین! ${toPersianDigits(res.score)}٪ درست`, `تسلط تو: ${toPersianDigits(Math.round(res.mastery))}٪`);
      else toastError('نیاز به مرور بیشتر', `نمره: ${toPersianDigits(res.score)}٪ — توضیح‌ها را دوباره بخوان و تکرار کن.`);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setAnswers({});
    setResult(null);
    load();
  };

  if (error) return <div className="card p-8 text-center"><p className="text-sm text-rose-500">{error}</p><Link href="/grammar" className="btn-primary mt-4">بازگشت به گرامر</Link></div>;
  if (!data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const { topic, questions, progress } = data;
  const answeredCount = Object.keys(answers).length;
  const resultById = new Map((result?.details || []).map((d) => [d.questionId, d]));

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/grammar" label="همهٔ موضوع‌های گرامر" />

      {/* Header */}
      <div className="card relative mt-3 overflow-hidden p-6">
        <div className="absolute -left-10 -top-14 h-44 w-44 rounded-full bg-violet-500/10 blur-2xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <LevelBadge level={topic.cefr} />
            <span className="badge bg-violet-500/10 text-violet-600 dark:text-violet-300"><Lightbulb className="h-3 w-3" /> {topic.category}</span>
            <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">تسلط فعلی: {toPersianDigits(Math.round(progress.mastery))}٪</span>
          </div>
          <h1 className="mt-3 text-2xl font-black">{topic.titleFa}</h1>
          <p className="en mt-1 text-sm font-semibold text-[var(--fg-muted)]" dir="ltr">{topic.titleEn}</p>
          <p className="mt-3 text-sm leading-7 text-[var(--fg-muted)]">{topic.summaryFa}</p>
          <ProgressBar value={progress.mastery} className="mt-4" />
        </div>
      </div>

      {/* Discovery: rules */}
      <section className="card mt-5 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><GraduationCap className="h-5 w-5 text-brand-500" /> قاعده را کشف کن</h2>
        {topic.explanationFa ? <p className="mt-3 whitespace-pre-line text-sm leading-8">{topic.explanationFa}</p> : null}
        <div className="mt-4 space-y-2">
          {topic.rules.map((r, i) => (
            <div key={i} className="flex items-start gap-3 rounded-xl bg-[var(--bg-soft)] p-3.5 text-sm leading-7">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-500/15 text-[11px] font-bold text-brand-600 dark:text-brand-300">{toPersianDigits(i + 1)}</span>
              <span>{r}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Examples */}
      {topic.examples.length ? (
        <section className="card mt-5 p-5 sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ListChecks className="h-5 w-5 text-accent-500" /> مثال‌های طبیعی</h2>
          <div className="space-y-2.5">
            {topic.examples.map((ex, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl border bg-[var(--bg-card)] p-3.5">
                <div className="min-w-0">
                  <p className="en-block text-sm font-semibold leading-6 sm:text-base" dir="ltr">{ex.en}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                    {ex.fa}
                    {ex.fa ? <SpeakMeaningButton meaningFa={ex.fa} size="sm" /> : null}
                  </p>
                </div>
                <SpeakButton text={ex.en} size="sm" rate={0.9} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Common Persian-speaker errors */}
      {topic.commonErrors.length ? (
        <section className="mt-5 rounded-2xl border border-rose-500/25 bg-rose-500/[.04] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-400">⚠️ خطاهای رایج فارسی‌زبان‌ها</h2>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">این خطاها از تفاوت ساختار فارسی و انگلیسی می‌آیند — با دیدن تفاوت، دیگر تکرارشان نمی‌کنی.</p>
          <div className="mt-4 space-y-3">
            {topic.commonErrors.map((e, i) => (
              <div key={i} className="rounded-xl bg-[var(--bg-card)] p-3.5">
                <p className="en-block flex items-start gap-1.5 text-sm text-rose-500" dir="ltr"><XCircle className="mt-1 h-4 w-4 shrink-0" /> <span className="line-through decoration-rose-400/60">{e.wrong}</span></p>
                <p className="en-block mt-1 flex items-start gap-1.5 text-sm font-semibold text-accent-700 dark:text-accent-300" dir="ltr"><Check className="mt-1 h-4 w-4 shrink-0" /> {e.right}</p>
                <p className="mt-1.5 text-xs leading-6 text-[var(--fg-muted)]">💡 {e.whyFa}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Practice */}
      {questions.length > 0 ? (
        <section className="card mt-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold"><ListChecks className="h-5 w-5 text-brand-500" /> تمرین تطبیقی</h2>
            <span className="text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(answeredCount)} از {toPersianDigits(questions.length)} پاسخ داده شد</span>
          </div>

          {result ? (
            <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mt-4 rounded-2xl bg-gradient-to-l from-brand-600 to-accent-600 p-5 text-center text-white">
              <Trophy className="mx-auto h-8 w-8 text-gold-400" />
              <p className="mt-2 text-sm text-white/80">نتیجهٔ این تمرین</p>
              <p className="mt-1 text-4xl font-black">{toPersianDigits(result.score)}٪</p>
              <p className="mt-1 text-sm">{toPersianDigits(result.correct)} پاسخ درست از {toPersianDigits(result.total)} سؤال</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
                <span className="rounded-full bg-white/15 px-3 py-1">تسلط جدید: {toPersianDigits(Math.round(result.mastery))}٪</span>
                {result.activity ? <span className="rounded-full bg-white/15 px-3 py-1">+{toPersianDigits(result.activity.xpAwarded)} XP</span> : null}
              </div>
            </motion.div>
          ) : null}

          <div className="mt-4 space-y-3.5">
            {questions.map((q, qi) => {
              const chosen = answers[q.id];
              const det = resultById.get(q.id);
              const locked = !!result;
              return (
                <div key={q.id} className="rounded-2xl border bg-[var(--bg-soft)] p-4">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-500/15 text-[11px] font-bold text-brand-600 dark:text-brand-300">{toPersianDigits(qi + 1)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="en-block text-sm font-bold leading-7 sm:text-base" dir="ltr">{q.prompt}</p>
                      {q.promptFa ? <p className="mt-0.5 text-xs text-[var(--fg-muted)]">{q.promptFa}</p> : null}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oi) => {
                      const isSel = chosen === oi;
                      const isCorrectOpt = det && oi === det.correctIndex;
                      const isWrongSel = det && isSel && !det.correct;
                      return (
                        <button
                          key={`${opt}-${oi}`}
                          onClick={() => { if (!locked) setAnswers((a) => ({ ...a, [q.id]: oi })); }}
                          disabled={locked}
                          className={cn(
                            'en flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-sm font-semibold transition-all',
                            !locked && 'hover:border-brand-400 hover:bg-brand-500/5',
                            isSel && !locked && 'border-brand-500 bg-brand-500/10',
                            !locked && !isSel && 'border-[var(--border)] bg-[var(--bg-card)]',
                            isCorrectOpt && 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300',
                            isWrongSel && 'border-rose-500 bg-rose-500/10 text-rose-600 line-through dark:text-rose-400',
                            locked && !isCorrectOpt && !isSel && 'border-[var(--border)] bg-[var(--bg-card)] opacity-60',
                          )}
                          dir="ltr"
                        >
                          <span>{opt}</span>
                          {isCorrectOpt ? <Check className="h-4 w-4 shrink-0 text-accent-500" /> : isWrongSel ? <XCircle className="h-4 w-4 shrink-0 text-rose-500" /> : null}
                        </button>
                      );
                    })}
                  </div>
                  {det && det.explanationFa ? (
                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-brand-500/10 p-3 text-xs leading-6 text-brand-800 dark:text-brand-200">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{det.explanationFa}</span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="mt-5">
            {result ? (
              <button onClick={retry} className="btn-primary w-full"><RotateCcw className="h-4 w-4" /> تمرین دوباره</button>
            ) : (
              <button onClick={submit} disabled={answeredCount === 0 || submitting} className="btn-primary w-full">
                {submitting ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />} ثبت پاسخ‌ها و دیدن نتیجه ({toPersianDigits(answeredCount)}/{toPersianDigits(questions.length)})
              </button>
            )}
          </div>
        </section>
      ) : null}

      <div className="mt-5 flex justify-between">
        <Link href="/grammar" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> بازگشت به فهرست</Link>
        <Link href="/practice" className="btn-soft"><ListChecks className="h-4 w-4" /> تمرین ترکیبی</Link>
      </div>
    </div>
  );
}
