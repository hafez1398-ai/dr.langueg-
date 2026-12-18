'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, Volume2, PartyPopper, ArrowLeft, BrainCircuit, Clock, Sparkles } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { ProgressBar, Spinner, EmptyState } from '@/components/ui';
import { BackLink } from '@/components/app-shell';
import { PictureCard } from '@/components/picture-card';
import { SpeakButton } from '@/components/speak-button';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { toPersianDigits } from '@/lib/persian';
import {  cn , formatMinutes } from '@/lib/utils';
import { speak } from '@/lib/speech';

interface Card {
  id: number; word: string; ipa: string; meaningFa: string; definitionEn: string; exampleEn: string; exampleFa: string;
  level: string; category: string; imageKey: string; partOfSpeech: string; status: string; intervalDays: number; repetitions: number; ease: number;
  options: string[]; receiptId: string;
}
interface ReviewResponse { cards: Card[]; totalDue: number; shown: number; upcoming: number; learningQueue: number }
interface GradeResponse {
  vocabId: number; correct: boolean; correctIndex: number; scheduledDays: number; next: { intervalDays: number; status: string };
  remaining: number; activity: { xpAwarded: number; totalXp: number; streak: number } | null; newAchievements: Array<{ id: string; title_fa: string; icon: string }>;
}

type Phase = 'loading' | 'front' | 'back' | 'finished';

export default function VocabularyReviewPage() {
  const { success, error: toastError } = useToast();
  const { speakMeaning } = usePersianVoice();
  const [phase, setPhase] = useState<Phase>('loading');
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctIndex: number } | null>(null);
  const [stats, setStats] = useState({ correct: 0, wrong: 0, xp: 0 });
  const [lastSchedule, setLastSchedule] = useState<{ days: number } | null>(null);
  const [totalDue, setTotalDue] = useState(0);
  const [upcoming, setUpcoming] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [newBadges, setNewBadges] = useState<Array<{ id: string; title_fa: string; icon: string }>>([]);
  const shownAt = useRef<number>(Date.now());
  const startedAt = useRef<number>(Date.now());

  const load = useCallback(async () => {
    setPhase('loading');
    try {
      const d = await apiGet<ReviewResponse>('/api/vocabulary/review?limit=20');
      setCards(d.cards);
      setTotalDue(d.totalDue);
      setUpcoming(d.upcoming);
      setRemaining(d.totalDue);
      setIndex(0);
      setSelected(null);
      setVerdict(null);
      setLastSchedule(null);
      setStats({ correct: 0, wrong: 0, xp: 0 });
      startedAt.current = Date.now();
      setPhase(d.cards.length ? 'front' : 'finished');
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
      setPhase('finished');
    }
  }, [toastError]);

  useEffect(() => { load(); }, [load]);

  const card = cards[index];

  useEffect(() => {
    if (phase === 'front' && card) {
      shownAt.current = Date.now();
      const t = setTimeout(() => speak(card.word, { rate: 0.85 }), 250);
      return () => clearTimeout(t);
    }
  }, [phase, card]);

  /**
   * Choose an option → the server grades it with the card receipt, schedules
   * the next review (SM-2) and returns the verdict. The client never reports
   * "correct": correctness comes from the receipt stored when the card was served.
   */
  const choose = async (i: number) => {
    if (phase !== 'front' || !card || submitting) return;
    setSelected(i);
    setSubmitting(true);
    setPhase('back');
    // «پخش فارسی معنی»: reading the meaning aloud right when the answer is revealed.
    speakMeaning(card.meaningFa);
    const timeMs = Date.now() - shownAt.current;
    try {
      const res = await apiPost<GradeResponse>('/api/vocabulary/review', { receiptId: card.receiptId, choiceIndex: i, timeMs });
      setVerdict({ correct: res.correct, correctIndex: res.correctIndex });
      setLastSchedule({ days: res.scheduledDays });
      setRemaining(res.remaining);
      setStats((s) => ({ correct: s.correct + (res.correct ? 1 : 0), wrong: s.wrong + (res.correct ? 0 : 1), xp: s.xp + (res.activity?.xpAwarded || 0) }));
      if (res.newAchievements?.length) setNewBadges((b) => [...b, ...res.newAchievements.filter((na) => !b.some((x) => x.id === na.id))]);
      if (res.activity?.xpAwarded) success(`+${toPersianDigits(res.activity.xpAwarded)} XP`, 'مرور امروز کامل شد!');
    } catch (e) {
      toastError('خطا در ثبت مرور', e instanceof Error ? e.message : '');
      // The card could not be graded (e.g. receipt expired) — reload the queue.
      setVerdict(null);
    } finally {
      setSubmitting(false);
    }
  };

  const advance = () => {
    if (index >= cards.length - 1) {
      setPhase('finished');
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
      setVerdict(null);
      setLastSchedule(null);
      setPhase('front');
    }
  };

  if (phase === 'loading') {
    return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  }

  if (phase === 'finished' && !cards.length) {
    return (
      <div>
        <BackLink href="/vocabulary" label="بازگشت به بانک واژگان" />
        <EmptyState
          icon={<PartyPopper className="h-8 w-8 text-accent-500" />}
          title="همهٔ مرورها انجام شده! 🎉"
          description={upcoming > 0 ? `${toPersianDigits(upcoming)} واژه در صف مرورهای آینده است. سیستم با فاصلهٔ هوشمند (SM-2) زمان مرور بعدی را تعیین می‌کند.` : 'هنوز واژه‌ای در جعبهٔ مرور نیست. از بانک واژگان یا درس‌ها واژه اضافه کن.'}
          action={<Link href="/vocabulary" className="btn-primary">رفتن به بانک واژگان</Link>}
        />
      </div>
    );
  }

  if (phase === 'finished') {
    const total = stats.correct + stats.wrong;
    const accuracy = total ? Math.round((stats.correct / total) * 100) : 0;
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    return (
      <div className="mx-auto max-w-xl">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
          <div className="bg-gradient-to-b from-accent-600 to-accent-500 px-6 pb-8 pt-8 text-white">
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-white/20"><PartyPopper className="h-8 w-8 text-gold-400" /></div>
            <h1 className="text-2xl font-black">مرور امروز کامل شد!</h1>
            <p className="mt-1 text-sm text-white/80">حافظهٔ تو با تکرار فاصله‌دار قوی‌تر شد 🧠</p>
          </div>
          <div className="grid grid-cols-3 gap-3 p-6">
            <div className="card-soft p-3"><p className="text-2xl font-black text-accent-600 dark:text-accent-400">{toPersianDigits(stats.correct)}</p><p className="text-[11px] text-[var(--fg-muted)]">پاسخ درست</p></div>
            <div className="card-soft p-3"><p className="text-2xl font-black text-rose-500">{toPersianDigits(stats.wrong)}</p><p className="text-[11px] text-[var(--fg-muted)]">نیاز به مرور</p></div>
            <div className="card-soft p-3"><p className="text-2xl font-black text-amber-500">{toPersianDigits(accuracy)}٪</p><p className="text-[11px] text-[var(--fg-muted)]">دقت</p></div>
          </div>
          <div className="space-y-2 px-6 pb-6 text-xs text-[var(--fg-muted)]">
            <p><Clock className="ml-1 inline h-3.5 w-3.5" /> زمان: {formatMinutes(minutes)} · {toPersianDigits(cards.length)} کارت مرور شد{stats.xp ? ` · +${toPersianDigits(stats.xp)} XP` : ''}</p>
            {newBadges.length ? <p className="text-amber-600 dark:text-amber-400">🏆 نشان جدید: {newBadges.map((b) => b.title_fa).join('، ')}</p> : null}
            {remaining > 0 ? <p className="font-semibold text-brand-600 dark:text-brand-300">هنوز {toPersianDigits(remaining)} کارت آمادهٔ مرور است.</p> : null}
          </div>
          <div className="grid gap-2 border-t p-4 sm:grid-cols-2">
            {remaining > 0 ? <button onClick={load} className="btn-primary">ادامهٔ مرور <ArrowLeft className="h-4 w-4" /></button> : <Link href="/dashboard" className="btn-primary">بازگشت به داشبورد</Link>}
            <Link href="/vocabulary" className="btn-ghost">بانک واژگان</Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!card) return null;

  const progressPct = ((index + (phase === 'back' ? 1 : 0)) / Math.max(1, cards.length)) * 100;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <BackLink href="/vocabulary" label="بانک واژگان" />
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--fg-muted)]">
          <span className="badge bg-amber-500/10 text-amber-600 dark:text-amber-400"><Clock className="h-3 w-3" /> باقی‌مانده: {toPersianDigits(Math.max(remaining, 0))}</span>
          <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400">✓ {toPersianDigits(stats.correct)}</span>
          <span className="badge bg-rose-500/10 text-rose-500">✕ {toPersianDigits(stats.wrong)}</span>
        </div>
      </div>

      <div className="mb-5 flex items-center gap-3">
        <ProgressBar value={progressPct} className="h-2.5" />
        <span className="shrink-0 text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(index + 1)}/{toPersianDigits(cards.length)}</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={card.id} initial={{ opacity: 0, x: -30, rotateY: -8 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.22 }}>
          <div className="card overflow-hidden">
            {/* Front: word + options */}
            <div className="flex flex-col items-center gap-4 p-6 text-center sm:p-8">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--fg-muted)]">
                <BrainCircuit className="h-4 w-4 text-brand-500" /> معنی درست کدام است؟
                <span className="badge bg-[var(--bg-soft)] text-[10px]">{card.level}</span>
              </div>
              <PictureCard imageKey={card.imageKey} size="lg" label={card.word} />
              <div dir="ltr">
                <h2 className="en text-3xl font-black sm:text-4xl">{card.word}</h2>
                <p className="en mt-1 text-sm text-[var(--fg-muted)]">/{card.ipa}/</p>
              </div>
              <button onClick={() => speak(card.word, { rate: 0.85 })} className="btn-soft btn-sm"><Volume2 className="h-4 w-4" /> پخش تلفظ</button>

              <div className="mt-2 grid w-full gap-2.5 sm:grid-cols-2">
                {card.options.map((opt, i) => {
                  const revealed = phase === 'back' && verdict !== null;
                  const isAnswer = revealed && i === verdict.correctIndex;
                  const isSel = selected === i;
                  return (
                    <button
                      key={`${opt}-${i}`}
                      onClick={() => choose(i)}
                      disabled={revealed}
                      className={cn(
                        'rounded-2xl border-2 px-4 py-3.5 text-sm font-bold transition-all',
                        !revealed && 'hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-soft',
                        revealed && isAnswer && 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300',
                        revealed && isSel && !isAnswer && 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400',
                        revealed && !isAnswer && !isSel && 'opacity-50',
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Back: full detail + self-grade */}
            {phase === 'back' ? (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="border-t bg-[var(--bg-soft)] p-5 sm:p-6">
                <div className={cn('mb-4 flex items-center gap-2 rounded-xl p-3 text-sm font-bold', verdict === null ? 'bg-[var(--bg-card)] text-[var(--fg-muted)]' : verdict.correct ? 'bg-accent-500/10 text-accent-700 dark:text-accent-300' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400')}>
                  {verdict === null ? (
                    <><Spinner className="h-4 w-4" /> در حال ثبت پاسخ…</>
                  ) : verdict.correct ? (
                    <><Check className="h-5 w-5" /> درست بود! ✨</>
                  ) : (
                    <><X className="h-5 w-5" /> پاسخ درست: «{card.meaningFa}»</>
                  )}
                  {lastSchedule ? (
                    <span className="mr-auto inline-flex items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg-muted)] ring-1 ring-[var(--border)]">
                      <Sparkles className="h-3 w-3 text-brand-500" /> مرور بعدی: {lastSchedule.days <= 1 ? 'فردا' : `${toPersianDigits(lastSchedule.days)} روز دیگر`}
                    </span>
                  ) : null}
                </div>
                <div className="rounded-2xl bg-[var(--bg-card)] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="en text-base font-black" dir="ltr">{card.word} <span className="text-xs font-normal text-[var(--fg-muted)]">/{card.ipa}/ · {card.partOfSpeech}</span></p>
                      <p className="mt-0.5 flex items-center gap-2 text-sm font-bold text-brand-600 dark:text-brand-300">
                        {card.meaningFa}
                        <SpeakMeaningButton meaningFa={card.meaningFa} size="sm" />
                      </p>
                    </div>
                    <SpeakButton text={card.word} size="sm" variant="soft" rate={0.85} />
                  </div>
                  <p className="en-block mt-2 text-xs leading-6" dir="ltr">{card.definitionEn}</p>
                  <div className="mt-3 rounded-xl bg-[var(--bg-soft)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="en-block text-sm font-semibold" dir="ltr">{card.exampleEn}</p>
                      <SpeakButton text={card.exampleEn} size="sm" />
                    </div>
                    <p className="mt-1 text-xs text-[var(--fg-muted)]">{card.exampleFa}</p>
                  </div>
                </div>

                <div className="mt-4">
                  <button onClick={advance} disabled={submitting || verdict === null} className="btn-primary w-full">
                    {index >= cards.length - 1 ? 'دیدن نتیجه' : 'کارت بعدی'} <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ) : null}
          </div>
        </motion.div>
      </AnimatePresence>

      <p className="mt-4 text-center text-[11px] text-[var(--fg-subtle)]">
        الگوریتم SM-2 بر اساس پاسخ‌های تو فاصلهٔ مرور بعدی را تنظیم می‌کند: هرچه راحت‌تر یادت بیاید، مرور بعدی دیرتر می‌آید.
      </p>
    </div>
  );
}
