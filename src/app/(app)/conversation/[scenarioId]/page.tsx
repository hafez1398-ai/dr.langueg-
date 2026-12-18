'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send, Mic, Square, Volume2, Bot, User, ArrowLeft, Lightbulb, Check, XCircle, Sparkles, Flag, RotateCcw,
  MessageSquareText, ChevronLeft, Info, Award, Clock,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { Spinner, ProgressBar } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';
import { SpeakMeaningButton } from '@/components/speak-meaning-button';
import { usePersianVoice } from '@/components/persian-voice-provider';
import { speak, stopSpeaking, createRecognizer, recognitionSupported, speechErrorMessage } from '@/lib/speech';

interface DetectedError {
  code: string; titleFa: string; explanationFa: string; wrong: string; correct: string; severity: 'low' | 'medium' | 'high';
}
interface ChatMessage {
  id?: number | string;
  role: 'user' | 'assistant';
  content: string;
  translationFa?: string | null;
  feedbackFa?: string | null;
  corrections?: DetectedError[];
  suggestions?: string[];
  turnScore?: number;
  provider?: string;
}
interface ScenarioInfo {
  id: string; titleFa: string; titleEn: string; descriptionFa: string; level: string; icon: string; accent: string;
  personaName: string; personaRoleFa: string; goalFa: string; keyPhrases: Array<{ en: string; fa: string }>; stepCount: number;
}
interface Report {
  sessionId: string; scenarioId: string; scenarioTitleFa: string; turns: number; score: number;
  strengthsFa: string[]; improvementsFa: string[]; topErrors: DetectedError[]; correctedSummary: string;
  transcript: Array<{ role: string; content: string; translationFa?: string | null; feedbackFa?: string | null; corrections?: DetectedError[] }>;
}
interface Activity { xpAwarded: number; totalXp: number; streak: number; newAchievements?: Array<{ id: string; title_fa: string; icon: string }>; leveledUp?: boolean }

export default function ConversationChatPage() {
  const params = useParams<{ scenarioId: string }>();
  const searchParams = useSearchParams();
  const resumeSessionId = searchParams.get('session');
  const router = useRouter();
  const { error: toastError } = useToast();
  const { speakMeaning } = usePersianVoice();

  const [scenario, setScenario] = useState<ScenarioInfo | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [ending, setEnding] = useState(false);
  const [showPhrases, setShowPhrases] = useState(false);
  const [showFa, setShowFa] = useState<Record<string, boolean>>({});
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [expandedCorrections, setExpandedCorrections] = useState<Record<string, boolean>>({});
  const recRef = useRef<ReturnType<typeof createRecognizer>>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const startedRef = useRef(false);
  const autoSpeakRef = useRef(true);
  autoSpeakRef.current = autoSpeak;

  const scrollBottom = () => setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);

  // Start (or resume) the session
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      try {
        if (resumeSessionId) {
          const d = await apiGet<{ session: { id: string; scenarioId: string; status: string; score: number; report: Report | null }; messages: Array<{ id: number; role: string; content: string; translationFa: string | null; feedbackFa: string | null; corrections: DetectedError[] }> }>(`/api/conversation/session?id=${resumeSessionId}`);
          if (d.session.status !== 'active') {
            // Completed session → go to report
            router.replace(`/conversation/report/${resumeSessionId}`);
            return;
          }
          const sList = await apiGet<{ scenarios: ScenarioInfo[] }>('/api/conversation/scenarios');
          const sc = sList.scenarios.find((x) => x.id === params.scenarioId) || null;
          setScenario(sc);
          setSessionId(d.session.id);
          setMessages(d.messages.map((m) => ({ id: m.id, role: m.role as 'user' | 'assistant', content: m.content, translationFa: m.translationFa, feedbackFa: m.feedbackFa, corrections: m.corrections })));
          const assistantCount = d.messages.filter((m) => m.role === 'assistant').length;
          setStepIndex(Math.max(0, Math.min((sc?.stepCount || 5) - 1, assistantCount - 1)));
          setLoading(false);
          scrollBottom();
          return;
        }
        const res = await apiPost<{ sessionId: string; scenario: ScenarioInfo; opening: { content: string; translationFa?: string }; suggestions: string[] }>('/api/conversation/start', { scenarioId: params.scenarioId });
        setScenario(res.scenario);
        setSessionId(res.sessionId);
        setMessages([{ id: 'opening', role: 'assistant', content: res.opening.content, translationFa: res.opening.translationFa || null }]);
        setSuggestions(res.suggestions || []);
        setLoading(false);
        scrollBottom();
        if (autoSpeakRef.current) setTimeout(() => speak(res.opening.content, { rate: 0.92 }), 500);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'خطا در شروع مکالمه');
        setLoading(false);
      }
    })();
  }, [params.scenarioId, resumeSessionId, router]);

  const send = useCallback(async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending || !sessionId || report) return;
    stopSpeaking();
    setInput('');
    setVoiceError('');
    setSuggestions([]);
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', content: message }]);
    setSending(true);
    scrollBottom();
    try {
      const res = await apiPost<{ reply: { reply: string; translationFa: string; corrections: DetectedError[]; feedbackFa: string; suggestions: string[]; finished: boolean; turnScore: number; provider: string }; report: Report | null; activity: Activity | null; stepIndex: number }>('/api/conversation/message', { sessionId, message });
      const r = res.reply;
      setMessages((m) => [...m, {
        id: `a-${Date.now()}`, role: 'assistant', content: r.reply, translationFa: r.translationFa,
        feedbackFa: r.feedbackFa, corrections: r.corrections || [], suggestions: r.suggestions || [], turnScore: r.turnScore, provider: r.provider,
      }]);
      setStepIndex(res.stepIndex);
      setSuggestions(r.suggestions || []);
      scrollBottom();
      if (autoSpeakRef.current) setTimeout(() => speak(r.reply, { rate: 0.92 }), 250);
      if (res.report) {
        setTimeout(() => {
          setReport(res.report);
          setActivity(res.activity);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 900);
      }
    } catch (e) {
      toastError('خطا در ارسال', e instanceof Error ? e.message : '');
      setInput(message);
    } finally {
      setSending(false);
    }
  }, [input, sending, sessionId, report, toastError]);

  const endEarly = async () => {
    if (!sessionId || ending) return;
    setEnding(true);
    stopSpeaking();
    try {
      const res = await apiPost<{ report: Report; activity: Activity | null }>('/api/conversation/end', { sessionId });
      setReport(res.report);
      setActivity(res.activity);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setEnding(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!recognitionSupported()) {
      setVoiceError('مرورگر تو از تشخیص گفتار پشتیبانی نمی‌کند. Chrome یا Edge استفاده کن یا جمله را تایپ کن.');
      return;
    }
    stopSpeaking();
    setVoiceError('');
    setInterim('');
    const rec = createRecognizer({
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        setInterim('');
        setListening(false);
        if (t.trim()) send(t.trim());
      },
      onError: (code) => {
        setVoiceError(speechErrorMessage(code));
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

  useEffect(() => () => { stopSpeaking(); recRef.current?.abort(); }, []);

  // ───────── Loading / error ─────────
  if (loading) {
    return <div className="grid min-h-[60vh] place-items-center"><div className="text-center"><Spinner className="mx-auto h-8 w-8 text-brand-500" /><p className="mt-3 text-xs text-[var(--fg-muted)]">در حال آماده‌سازی مکالمه…</p></div></div>;
  }
  if (error || !scenario) {
    return (
      <div className="card mx-auto mt-8 max-w-md p-8 text-center">
        <p className="text-sm text-rose-500">{error || 'سناریو پیدا نشد'}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Link href="/conversation" className="btn-primary">بازگشت به آزمایشگاه مکالمه</Link>
        </div>
      </div>
    );
  }

  // ───────── Report screen ─────────
  if (report) {
    return <ReportView report={report} activity={activity} scenario={scenario} />;
  }

  const pct = Math.min(100, ((stepIndex + 1) / Math.max(1, scenario.stepCount)) * 100);

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-3xl flex-col">
      {/* Header */}
      <div className="card flex items-center gap-3 p-3">
        <Link href="/conversation" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[var(--fg-muted)] hover:bg-black/5 dark:hover:bg-white/5" aria-label="بازگشت"><ArrowLeft className="h-5 w-5" /></Link>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-base font-black text-white shadow" style={{ background: `linear-gradient(135deg, ${scenario.accent}, ${scenario.accent}bb)` }}>{scenario.personaName[0]}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold">{scenario.personaName} <span className="text-[11px] font-normal text-[var(--fg-muted)]">· {scenario.personaRoleFa}</span></p>
          <p className="truncate text-[11px] text-[var(--fg-muted)]">{scenario.titleFa} — {scenario.goalFa}</p>
          <ProgressBar value={pct} className="mt-1.5 h-1.5" color={`linear-gradient(90deg, ${scenario.accent}, ${scenario.accent}99)`} />
        </div>
        <button onClick={() => setShowPhrases((s) => !s)} className="btn-ghost btn-sm hidden sm:inline-flex"><Lightbulb className="h-3.5 w-3.5" /> عبارت‌ها</button>
        <button onClick={endEarly} disabled={ending} className="btn-danger btn-sm">{ending ? <Spinner className="h-3.5 w-3.5" /> : <Flag className="h-3.5 w-3.5" />} پایان و گزارش</button>
      </div>

      {showPhrases ? (
        <div className="mt-3 grid gap-2 rounded-2xl border bg-[var(--bg-card)] p-3 sm:grid-cols-2">
          {scenario.keyPhrases.map((kp, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-soft)] p-2.5">
              <div className="min-w-0">
                <p className="en truncate text-xs font-bold" dir="ltr">{kp.en}</p>
                <p className="flex items-center gap-1.5 truncate text-[10px] text-[var(--fg-muted)]">
                  {kp.fa}
                  {kp.fa ? <SpeakMeaningButton meaningFa={kp.fa} size="sm" className="h-6 w-6" /> : null}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button onClick={() => speak(kp.en, { rate: 0.9 })} className="grid h-7 w-7 place-items-center rounded-full bg-brand-500/10 text-brand-500" title="پخش"><Volume2 className="h-3.5 w-3.5" /></button>
                <button onClick={() => setInput(kp.en)} className="grid h-7 w-7 place-items-center rounded-full bg-accent-500/10 text-accent-500" title="استفاده در پاسخ"><MessageSquareText className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Messages */}
      <div className="mt-3 flex-1 space-y-3 overflow-y-auto rounded-2xl border bg-[var(--bg-soft)]/60 p-3 sm:p-4">
        {messages.map((m, i) => {
          const isUser = m.role === 'user';
          const key = String(m.id ?? i);
          const coach = !isUser ? m.feedbackFa : null;
          const corr = !isUser ? (m.corrections || []) : [];
          const expanded = expandedCorrections[key] ?? (corr.length > 0);
          return (
            <motion.div key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex gap-2.5', isUser ? 'flex-row-reverse' : '')}>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-white', isUser ? 'bg-brand-600' : '')} style={!isUser ? { background: scenario.accent } : undefined}>
                {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </span>
              <div className={cn('max-w-[82%] space-y-2', isUser ? 'items-end text-left' : '')}>
                <div className={cn('rounded-2xl px-4 py-3 shadow-sm', isUser ? 'rounded-tl-md bg-brand-600 text-white' : 'rounded-tr-md border bg-[var(--bg-card)]')}>
                  <p className="en-block whitespace-pre-wrap text-sm leading-7" dir="ltr">{m.content}</p>
                  {!isUser && m.translationFa ? (
                    <div className="mt-2 border-t pt-2">
                      <button
                        onClick={() => {
                          const next = !showFa[key];
                          setShowFa((s) => ({ ...s, [key]: next }));
                          if (next && m.translationFa) speakMeaning(m.translationFa);
                        }}
                        className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-300"
                      >
                        {showFa[key] ? 'پنهان کردن ترجمه' : 'نمایش ترجمهٔ فارسی'}
                      </button>
                      {showFa[key] ? (
                        <p className="mt-1 flex items-start gap-2 text-xs leading-6 text-[var(--fg-muted)]">
                          <span>{m.translationFa}</span>
                          {m.translationFa ? <SpeakMeaningButton meaningFa={m.translationFa} size="sm" className="shrink-0" /> : null}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {!isUser ? (
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => speak(m.content, { rate: 0.92 })} className="grid h-7 w-7 place-items-center rounded-full bg-[var(--bg-card)] text-[var(--fg-muted)] ring-1 ring-[var(--border)] hover:text-brand-500" title="پخش صدا"><Volume2 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setAutoSpeak((a) => !a)} className={cn('rounded-full px-2 py-1 text-[10px] font-semibold ring-1 ring-[var(--border)]', autoSpeak ? 'text-brand-600 dark:text-brand-300' : 'text-[var(--fg-subtle)]')}>
                      {autoSpeak ? '🔊 پخش خودکار روشن' : '🔇 پخش خودکار خاموش'}
                    </button>
                  </div>
                ) : null}

                {/* Coach feedback attached to assistant reply */}
                {!isUser && (coach || corr.length > 0) ? (
                  <div className={cn('rounded-2xl border p-3 text-xs', corr.length ? 'border-amber-500/30 bg-amber-500/[.06]' : 'border-accent-500/30 bg-accent-500/[.06]')}>
                    <button onClick={() => setExpandedCorrections((s) => ({ ...s, [key]: !expanded }))} className="flex w-full items-center justify-between gap-2 text-right">
                      <span className="flex items-center gap-1.5 font-bold">
                        {corr.length ? <Lightbulb className="h-4 w-4 text-amber-500" /> : <Check className="h-4 w-4 text-accent-500" />}
                        {corr.length ? `مربی: ${toPersianDigits(corr.length)} نکته برای بهتر شدن` : 'مربی: جمله‌ات طبیعی بود ✨'}
                      </span>
                      <ChevronLeft className={cn('h-4 w-4 transition-transform', expanded && '-rotate-90')} />
                    </button>
                    {expanded ? (
                      <div className="mt-2 space-y-2">
                        {corr.map((c, ci) => (
                          <div key={ci} className="rounded-xl bg-[var(--bg-card)] p-2.5">
                            <p className="font-bold text-amber-700 dark:text-amber-300">{c.titleFa}</p>
                            <p className="en-block mt-1 text-rose-500 line-through" dir="ltr">{c.wrong}</p>
                            <p className="en-block font-semibold text-accent-700 dark:text-accent-300" dir="ltr">✓ {c.correct}</p>
                            <p className="mt-1 leading-5 text-[var(--fg-muted)]">{c.explanationFa}</p>
                          </div>
                        ))}
                        {coach ? <p className="leading-6 text-[var(--fg-muted)]">{coach}</p> : null}
                        {typeof m.turnScore === 'number' ? <p className="text-[11px] font-semibold text-brand-600 dark:text-brand-300">نمرهٔ این نوبت: {toPersianDigits(Math.round(m.turnScore))}٪</p> : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </motion.div>
          );
        })}

        {sending ? (
          <div className="flex gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white" style={{ background: scenario.accent }}><Bot className="h-4 w-4" /></span>
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tr-md border bg-[var(--bg-card)] px-4 py-3">
              {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-[var(--fg-subtle)]" style={{ animationDelay: `${d * 0.15}s` }} />)}
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && !sending ? (
        <div className="mt-3">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--fg-muted)]"><Lightbulb className="h-3.5 w-3.5 text-amber-500" /> می‌تونی این‌طور جواب بدی (کلیک کن):</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s, i) => (
              <button key={i} onClick={() => { setInput(s); inputRef.current?.focus(); }} className="en-block rounded-xl border border-brand-500/30 bg-brand-500/[.06] px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-500/15 dark:text-brand-200" dir="ltr">
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {voiceError ? <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-5 text-amber-700 dark:text-amber-300">{voiceError}</p> : null}

      {/* Composer */}
      <div className="mt-3 flex items-end gap-2">
        <button
          onClick={toggleMic}
          className={cn('relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white shadow transition active:scale-95', listening ? 'bg-rose-500' : 'bg-accent-500 hover:bg-accent-400')}
          title={listening ? 'توقف ضبط' : 'صحبت با میکروفون'}
        >
          {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          {listening ? <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-2xl bg-rose-500/50" /> : null}
        </button>
        <div className="relative flex-1">
          <textarea
            ref={inputRef}
            value={listening && interim ? interim : input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            dir="auto"
            placeholder={listening ? 'در حال شنیدن… انگلیسی صحبت کن' : 'پاسخ انگلیسی‌ات را بنویس یا میکروفون را بزن… (Enter برای ارسال)'}
            className="input max-h-32 min-h-[48px] py-3 en-block"
            disabled={sending || listening}
          />
        </div>
        <button onClick={() => send()} disabled={!input.trim() || sending} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white shadow transition hover:bg-brand-500 active:scale-95 disabled:opacity-40" title="ارسال">
          {sending ? <Spinner className="h-5 w-5" /> : <Send className="h-5 w-5 -scale-x-100" />}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────── Report ───────────────────────────
function ReportView({ report, activity, scenario }: { report: Report; activity: Activity | null; scenario: ScenarioInfo }) {
  const score = report.score || 0;
  const scoreColor = score >= 85 ? '#12b98f' : score >= 70 ? '#4562f0' : score >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden text-center">
        <div className="relative bg-gradient-to-l from-brand-700 via-brand-600 to-accent-600 px-6 pb-8 pt-8 text-white">
          <Award className="mx-auto h-10 w-10 text-gold-400" />
          <h1 className="mt-2 text-2xl font-black">گزارش روانی مکالمه</h1>
          <p className="mt-1 text-sm text-white/80">{report.scenarioTitleFa} — با {scenario.personaName}</p>
          <div className="mt-4 inline-flex items-end gap-2 rounded-2xl bg-white/15 px-6 py-3 backdrop-blur">
            <span className="text-5xl font-black leading-none">{toPersianDigits(score)}</span>
            <span className="pb-1 text-sm text-white/85">از ۱۰۰</span>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-3 py-1"><MessageSquareText className="ml-1 inline h-3.5 w-3.5" /> {toPersianDigits(report.turns)} نوبت گفتگو</span>
            {activity ? <span className="rounded-full bg-white/15 px-3 py-1">+{toPersianDigits(activity.xpAwarded)} XP</span> : null}
            {activity ? <span className="rounded-full bg-white/15 px-3 py-1">🔥 {toPersianDigits(activity.streak)} روز پیوسته</span> : null}
          </div>
        </div>
      </motion.div>

      {activity?.newAchievements?.length ? (
        <div className="rounded-2xl bg-gold-400/10 p-4 text-center text-sm font-bold text-amber-700 dark:text-amber-300">
          🏆 نشان جدید: {activity.newAchievements.map((a) => a.title_fa).join('، ')}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-accent-600 dark:text-accent-400"><Check className="h-4 w-4" /> نقاط قوت تو</h2>
          <ul className="space-y-2 text-xs leading-6">
            {report.strengthsFa.map((s, i) => <li key={i} className="flex items-start gap-2 rounded-xl bg-accent-500/[.07] p-2.5"><span>✅</span><span>{s}</span></li>)}
            {report.strengthsFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400"><Lightbulb className="h-4 w-4" /> پیشنهاد برای بهتر شدن</h2>
          <ul className="space-y-2 text-xs leading-6">
            {report.improvementsFa.map((s, i) => <li key={i} className="flex items-start gap-2 rounded-xl bg-amber-500/[.07] p-2.5"><span>🎯</span><span>{s}</span></li>)}
            {report.improvementsFa.length === 0 ? <li className="text-[var(--fg-muted)]">—</li> : null}
          </ul>
        </div>
      </div>

      {report.topErrors?.length ? (
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><XCircle className="h-4 w-4 text-rose-500" /> پرتکرارترین خطاهای تو در این مکالمه</h2>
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
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> نسخهٔ اصلاح‌شدهٔ صحبت‌های تو</h2>
          <p className="text-xs leading-7 text-[var(--fg-muted)]">{report.correctedSummary}</p>
        </div>
      ) : null}

      <div className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Info className="h-4 w-4 text-brand-500" /> متن کامل مکالمه</h2>
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {report.transcript.map((m, i) => (
            <div key={i} className={cn('rounded-xl p-2.5 text-xs leading-6', m.role === 'user' ? 'bg-brand-500/[.07]' : 'bg-[var(--bg-soft)]')}>
              <p className="mb-0.5 text-[10px] font-bold text-[var(--fg-muted)]">{m.role === 'user' ? 'تو' : scenario.personaName}</p>
              <p className="en-block" dir="ltr">{m.content}</p>
              {m.translationFa ? <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{m.translationFa}</p> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Link href={`/conversation/${scenario.id}`} className="btn-primary"><RotateCcw className="h-4 w-4" /> گفتگوی دوباره</Link>
        <Link href="/conversation" className="btn-ghost">سناریوهای دیگر</Link>
        <Link href="/dashboard" className="btn-soft">داشبورد</Link>
      </div>
    </div>
  );
}
