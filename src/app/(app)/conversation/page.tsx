'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { MessagesSquare, Play, Trophy, Clock, Star, ChevronDown, History, Bot, Volume2, Mic, Sparkles } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import { PageHeader, EmptyState, ProgressBar } from '@/components/ui';
import { DynIcon } from '@/components/icons';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { cn, CEFR_META, type Cefr } from '@/lib/utils';

interface ScenarioItem {
  id: string; titleFa: string; titleEn: string; descriptionFa: string; level: string; icon: string; accent: string;
  personaName: string; personaRoleFa: string; goalFa: string; steps: number;
  keyPhrases: Array<{ en: string; fa: string }>; done: number; bestScore: number; lastAt: string | null;
}
interface HistoryItem { id: string; scenarioId: string; scenarioTitleFa: string; status: string; turns: number; score: number; startedAt: string; endedAt: string | null }

export default function ConversationLabPage() {
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    Promise.all([
      apiGet<{ scenarios: ScenarioItem[] }>('/api/conversation/scenarios'),
      apiGet<{ sessions: HistoryItem[] }>('/api/conversation/history'),
    ])
      .then(([s, h]) => { setScenarios(s.scenarios); setHistory(h.sessions); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const completedSessions = history.filter((h) => h.status === 'completed');
  const avgScore = completedSessions.length ? Math.round(completedSessions.reduce((s, h) => s + h.score, 0) / completedSessions.length) : 0;

  return (
    <div>
      <PageHeader
        title="آزمایشگاه مکالمه"
        subtitle="با شخصیت‌های هوشمند انگلیسی صحبت کن — با صدا یا تایپ. هر جمله‌ات تحلیل می‌شود: تصحیح خطا، بازخورد فارسی و گزارش روانی در پایان"
        icon={<MessagesSquare className="h-6 w-6" />}
        actions={
          <button onClick={() => setShowHistory((s) => !s)} className="btn-ghost">
            <History className="h-4 w-4" /> تاریخچهٔ مکالمه‌ها ({toPersianDigits(history.length)})
          </button>
        }
      />

      {/* How it works */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { icon: <Bot className="h-5 w-5" />, title: 'شخصیت هوشمند نقش‌آفرینی می‌کند', desc: 'هر سناریو یک شخصیت با هدف مشخص دارد و مکالمه را گام‌به‌گام پیش می‌برد.' },
          { icon: <Mic className="h-5 w-5" />, title: 'با صدا یا تایپ صحبت کن', desc: 'میکروفون را بزن و انگلیسی بگو (تشخیص گفتار مرورگر) یا جمله‌ات را بنویس.' },
          { icon: <Sparkles className="h-5 w-5" />, title: 'بازخورد لحظه‌ای و گزارش نهایی', desc: 'خطاهای رایج فارسی‌زبان‌ها تصحیح و در پایان گزارش روانی و نمره می‌گیری.' },
        ].map((f, i) => (
          <div key={i} className="card flex items-start gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500">{f.icon}</span>
            <div>
              <p className="text-sm font-bold">{f.title}</p>
              <p className="mt-1 text-[11px] leading-5 text-[var(--fg-muted)]">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* History panel */}
      {showHistory ? (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="card mb-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
            <p className="text-sm font-bold">تاریخچهٔ جلسه‌های تو</p>
            {completedSessions.length ? <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">میانگین نمره: {toPersianDigits(avgScore)}٪</span> : null}
          </div>
          {history.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--fg-muted)]">هنوز مکالمه‌ای نداشته‌ای. اولین سناریو را شروع کن!</p>
          ) : (
            <div className="divide-y">
              {history.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4">
                  <div className="flex items-center gap-3">
                    <span className={cn('grid h-9 w-9 place-items-center rounded-xl text-xs font-bold', h.status === 'completed' ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400' : 'bg-amber-500/10 text-amber-600')}>
                      {h.status === 'completed' ? '✓' : '…'}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{h.scenarioTitleFa}</p>
                      <p className="text-[11px] text-[var(--fg-muted)]">{toPersianDigits(h.turns)} نوبت گفتگو · {timeAgoFa(h.startedAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {h.status === 'completed' ? <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">نمره {toPersianDigits(h.score)}٪</span> : <span className="badge bg-amber-500/10 text-amber-600">ناتمام</span>}
                    {h.status === 'completed' ? (
                      <Link href={`/conversation/report/${h.id}`} className="btn-soft btn-sm">گزارش کامل</Link>
                    ) : h.turns > 0 ? (
                      <Link href={`/conversation/${h.scenarioId}?session=${h.id}`} className="btn-soft btn-sm">ادامه</Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-64 rounded-2xl" />)}
        </div>
      ) : scenarios.length === 0 ? (
        <EmptyState icon={<MessagesSquare className="h-8 w-8" />} title="سناریویی در دسترس نیست" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((s, i) => {
            const meta = CEFR_META[s.level as Cefr];
            const open = expanded === s.id;
            return (
              <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.3) }} className="card hover-lift flex flex-col overflow-hidden">
                <div className="flex items-start gap-3 p-4 pb-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white shadow-md" style={{ background: `linear-gradient(135deg, ${s.accent}, ${s.accent}bb)` }}>
                    <DynIcon name={s.icon} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-base font-extrabold">{s.titleFa}</h3>
                      <span className="en badge px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: meta?.color || '#4562f0' }}>{s.level}</span>
                    </div>
                    <p className="en-block truncate text-xs text-[var(--fg-muted)]" dir="ltr">{s.titleEn}</p>
                  </div>
                </div>
                <div className="flex-1 px-4">
                  <p className="text-xs leading-6 text-[var(--fg-muted)]">{s.descriptionFa}</p>
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--bg-soft)] p-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: s.accent }}>{s.personaName[0]}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold">{s.personaName} <span className="font-normal text-[var(--fg-muted)]">· {s.personaRoleFa}</span></p>
                      <p className="truncate text-[10px] text-[var(--fg-muted)]">🎯 {s.goalFa}</p>
                    </div>
                  </div>
                  <button onClick={() => setExpanded(open ? null : s.id)} className="mt-2.5 flex w-full items-center justify-between rounded-lg px-1 py-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-brand-600">
                    <span>عبارت‌های کلیدی این موقعیت ({toPersianDigits(s.keyPhrases.length)})</span>
                    <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
                  </button>
                  {open ? (
                    <div className="mb-3 space-y-1.5 rounded-xl border bg-[var(--bg-card)] p-2.5">
                      {s.keyPhrases.map((kp, ki) => (
                        <div key={ki} className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="min-w-0">
                            <p className="en truncate font-semibold" dir="ltr">{kp.en}</p>
                            <p className="flex items-center gap-1.5 truncate text-[10px] text-[var(--fg-muted)]">
                              {kp.fa}
                              {kp.fa ? <SpeakMeaningButton meaningFa={kp.fa} size="sm" className="h-6 w-6" /> : null}
                            </p>
                          </div>
                          <Volume2 className="h-3.5 w-3.5 shrink-0 cursor-pointer text-brand-500" onClick={() => import('@/lib/speech').then((m) => m.speak(kp.en, { rate: 0.9 }))} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="mt-auto border-t p-3.5">
                  <div className="mb-2.5 flex items-center justify-between text-[11px] text-[var(--fg-muted)]">
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {toPersianDigits(s.steps)} نوبت گفتگو</span>
                    {s.done > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400"><Trophy className="h-3 w-3" /> بهترین: {toPersianDigits(s.bestScore)}٪ · {toPersianDigits(s.done)} بار</span>
                    ) : (
                      <span className="inline-flex items-center gap-1"><Star className="h-3 w-3" /> جدید</span>
                    )}
                  </div>
                  {s.done > 0 ? <ProgressBar value={s.bestScore} className="mb-2.5 h-1.5" color={`linear-gradient(90deg, ${s.accent}, ${s.accent}99)`} /> : null}
                  <Link href={`/conversation/${s.id}`} className="btn-primary w-full"><Play className="h-4 w-4" /> شروع مکالمه</Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
