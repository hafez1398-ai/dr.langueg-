'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Award, Check, Lightbulb, XCircle, Sparkles, Info, RotateCcw, ArrowLeft, MessageSquareText } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import { Spinner } from '@/components/ui';
import { BackLink } from '@/components/app-shell';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface DetectedError { code: string; titleFa: string; explanationFa: string; wrong: string; correct: string; severity: string }
interface Report {
  sessionId: string; scenarioId: string; scenarioTitleFa: string; turns: number; score: number;
  strengthsFa: string[]; improvementsFa: string[]; topErrors: DetectedError[]; correctedSummary: string;
  transcript: Array<{ role: string; content: string; translationFa?: string | null }>;
}
interface SessionResponse {
  session: { id: string; scenarioId: string; status: string; turns: number; score: number; startedAt: string; endedAt: string | null; report: Report | null };
  messages: Array<{ id: number; role: string; content: string; translationFa: string | null }>;
}

export default function ConversationReportPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<SessionResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet<SessionResponse>(`/api/conversation/session?id=${params.id}`).then(setData).catch((e) => setError(e instanceof Error ? e.message : 'خطا در بارگذاری گزارش'));
  }, [params.id]);

  if (error) return <div className="card mx-auto mt-8 max-w-md p-8 text-center"><p className="text-sm text-rose-500">{error}</p><Link href="/conversation" className="btn-primary mt-4">بازگشت</Link></div>;
  if (!data) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;

  const report = data.session.report;
  const score = report?.score ?? data.session.score ?? 0;
  const scoreColor = score >= 85 ? '#12b98f' : score >= 70 ? '#4562f0' : score >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <BackLink href="/conversation" label="آزمایشگاه مکالمه" />

      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
        <div className="bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 px-6 pb-8 pt-8 text-white">
          <Award className="mx-auto h-10 w-10 text-gold-400" />
          <h1 className="mt-2 text-2xl font-black">گزارش مکالمه</h1>
          <p className="mt-1 text-sm text-white/80">{report?.scenarioTitleFa || data.session.scenarioId} · {timeAgoFa(data.session.startedAt)}</p>
          <p className="mt-4 text-5xl font-black" style={{ color: '#fff' }}>{toPersianDigits(score)}<span className="text-base font-normal text-white/70"> / ۱۰۰</span></p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-3 py-1"><MessageSquareText className="ml-1 inline h-3.5 w-3.5" /> {toPersianDigits(report?.turns ?? data.session.turns)} نوبت گفتگو</span>
            <span className="rounded-full bg-white/15 px-3 py-1" style={{ background: scoreColor + '55' }}>
              {score >= 85 ? 'عالی' : score >= 70 ? 'خوب' : score >= 50 ? 'قابل قبول' : 'نیاز به تمرین'}
            </span>
          </div>
        </div>
      </motion.div>

      {report ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-accent-600 dark:text-accent-400"><Check className="h-4 w-4" /> نقاط قوت</h2>
              <ul className="space-y-2 text-xs leading-6">
                {report.strengthsFa.map((s, i) => <li key={i} className="flex items-start gap-2 rounded-xl bg-accent-500/[.07] p-2.5"><span>✅</span><span>{s}</span></li>)}
                {report.strengthsFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
              </ul>
            </div>
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400"><Lightbulb className="h-4 w-4" /> پیشنهادها</h2>
              <ul className="space-y-2 text-xs leading-6">
                {report.improvementsFa.map((s, i) => <li key={i} className="flex items-start gap-2 rounded-xl bg-amber-500/[.07] p-2.5"><span>🎯</span><span>{s}</span></li>)}
                {report.improvementsFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
              </ul>
            </div>
          </div>

          {report.topErrors?.length ? (
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><XCircle className="h-4 w-4 text-rose-500" /> خطاهای پرتکرار</h2>
              <div className="space-y-2.5">
                {report.topErrors.map((e, i) => (
                  <div key={i} className="rounded-xl bg-[var(--bg-soft)] p-3">
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{e.titleFa}</p>
                    <p className="en-block mt-1 text-xs text-rose-500 line-through" dir="ltr">{e.wrong}</p>
                    <p className="en-block text-xs font-semibold text-accent-700 dark:text-accent-300" dir="ltr">✓ {e.correct}</p>
                    <p className="mt-1 text-[11px] leading-5 text-[var(--fg-muted)]">{e.explanationFa}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {report.correctedSummary ? (
            <div className="card p-5">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> نسخهٔ اصلاح‌شده</h2>
              <p className="text-xs leading-7 text-[var(--fg-muted)]">{report.correctedSummary}</p>
            </div>
          ) : null}
        </>
      ) : (
        <div className="card p-6 text-center text-xs text-[var(--fg-muted)]">این جلسه هنوز تکمیل نشده و گزارش تحلیلی ندارد.</div>
      )}

      <div className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Info className="h-4 w-4 text-brand-500" /> متن مکالمه</h2>
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {data.messages.map((m) => (
            <div key={m.id} className={cn('rounded-xl p-2.5 text-xs leading-6', m.role === 'user' ? 'bg-brand-500/[.07]' : 'bg-[var(--bg-soft)]')}>
              <p className="mb-0.5 text-[10px] font-bold text-[var(--fg-muted)]">{m.role === 'user' ? 'تو' : 'شخصیت'}</p>
              <p className="en-block" dir="ltr">{m.content}</p>
              {m.translationFa ? <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{m.translationFa}</p> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Link href={`/conversation/${data.session.scenarioId}`} className="btn-primary"><RotateCcw className="h-4 w-4" /> گفتگوی دوباره</Link>
        <Link href="/conversation" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> سناریوهای دیگر</Link>
        <Link href="/dashboard" className="btn-soft">داشبورد</Link>
      </div>
    </div>
  );
}
