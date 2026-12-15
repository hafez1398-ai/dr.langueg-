'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Bot, Send, Sparkles, Plus, MessageCircle, Lightbulb, Check, XCircle, History, Trash2, ArrowLeft, GraduationCap, Info,
} from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { Spinner, Modal } from '@/components/ui';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface Correction { wrong: string; correct: string; titleFa: string; explanationFa: string }
interface Meta { followUps?: string[]; corrections?: Correction[]; provider?: string; suggestedPractice?: { labelFa: string; href: string } | null }
interface TutorMessage { id: number | string; role: 'user' | 'assistant'; content: string; meta?: Meta; createdAt?: string }
interface SessionSummary { id: string; title: string; created_at: string; updated_at: string }
interface AskResponse {
  sessionId: string;
  reply: { answer: string; followUps: string[]; corrections: Correction[]; provider: string; suggestedPractice?: { labelFa: string; href: string } | null };
  activity: { xpAwarded: number; totalXp: number; streak: number } | null;
}

export default function TutorPage() {
  const { error: toastError, success } = useToast();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [quickPrompts, setQuickPrompts] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [xpFloat, setXpFloat] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollBottom = () => setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);

  const loadSessions = useCallback(async () => {
    try {
      const d = await apiGet<{ sessions: SessionSummary[]; quickPrompts: string[] }>('/api/tutor');
      setSessions(d.sessions);
      setQuickPrompts(d.quickPrompts);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  const openSession = async (id: string) => {
    setLoadingSession(true);
    setShowHistory(false);
    try {
      const d = await apiGet<{ session: { id: string; title: string }; messages: TutorMessage[] }>(`/api/tutor?sessionId=${id}`);
      setSessionId(d.session.id);
      setMessages(d.messages.map((m) => ({ id: m.id, role: m.role, content: m.content, meta: m.meta, createdAt: m.createdAt })));
      scrollBottom();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoadingSession(false);
    }
  };

  const newChat = () => {
    setSessionId(null);
    setMessages([]);
    setShowHistory(false);
    textareaRef.current?.focus();
  };

  const ask = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setInput('');
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', content: message }]);
    setSending(true);
    scrollBottom();
    try {
      const res = await apiPost<AskResponse>('/api/tutor', { sessionId: sessionId || undefined, message });
      setSessionId(res.sessionId);
      setMessages((m) => [...m, {
        id: `a-${Date.now()}`, role: 'assistant', content: res.reply.answer,
        meta: { followUps: res.reply.followUps, corrections: res.reply.corrections, provider: res.reply.provider, suggestedPractice: res.reply.suggestedPractice },
      }]);
      scrollBottom();
      if (res.activity?.xpAwarded) {
        setXpFloat(`+${toPersianDigits(res.activity.xpAwarded)} XP`);
        setTimeout(() => setXpFloat(null), 1300);
      }
      loadSessions();
    } catch (e) {
      toastError('خطا در دریافت پاسخ', e instanceof Error ? e.message : '');
      setInput(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-3xl flex-col">
      {/* Header */}
      <div className="card flex items-center gap-3 p-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow"><Bot className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">معلم هوشمند LINGUA</p>
          <p className="truncate text-[11px] text-[var(--fg-muted)]">تشخیص سطح، توضیح فارسی گرامر، تصحیح خطا، برنامهٔ شخصی و تمرین پیشنهادی</p>
        </div>
        <button onClick={() => setShowHistory(true)} className="btn-ghost btn-sm"><History className="h-4 w-4" /> <span className="hidden sm:inline">گفتگوهای قبلی</span></button>
        <button onClick={newChat} className="btn-soft btn-sm"><Plus className="h-4 w-4" /> گفتگوی جدید</button>
      </div>

      {xpFloat ? <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: -4 }} className="pointer-events-none fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-amber-500 px-4 py-1.5 text-sm font-black text-white shadow-lg">{xpFloat}</motion.div> : null}

      {/* Chat area */}
      <div className="mt-3 flex-1 space-y-3 overflow-y-auto rounded-2xl border bg-[var(--bg-soft)]/60 p-3 sm:p-4">
        {loadingSession ? (
          <div className="grid h-full place-items-center"><Spinner className="h-6 w-6 text-brand-500" /></div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-glow"><GraduationCap className="h-8 w-8" /></span>
            <h2 className="mt-4 text-lg font-black">سلام! چطور می‌توانم کمکت کنم؟</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[var(--fg-muted)]">
              من معلم هوشمند تو هستم. سطحت را می‌شناسم، ضعف‌هایت را می‌دانم و به فارسی روان توضیح می‌دهم.
              کافی است بپرسی — یا یکی از پیشنهادهای زیر را بزن:
            </p>
            <div className="mt-4 grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {quickPrompts.map((p, i) => (
                <button key={i} onClick={() => ask(p)} className="rounded-xl border border-brand-500/25 bg-brand-500/[.05] px-3 py-2.5 text-right text-xs font-semibold transition hover:border-brand-400 hover:bg-brand-500/10">
                  <Sparkles className="ml-1 inline h-3.5 w-3.5 text-brand-500" /> {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => {
            const isUser = m.role === 'user';
            return (
              <motion.div key={String(m.id ?? i)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex gap-2.5', isUser && 'flex-row-reverse')}>
                <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-white', isUser ? 'bg-brand-600' : 'bg-gradient-to-br from-brand-600 to-accent-500')}>
                  {isUser ? <span className="text-xs font-bold">تو</span> : <Bot className="h-4 w-4" />}
                </span>
                <div className={cn('max-w-[85%] space-y-2', isUser && 'text-left')}>
                  <div className={cn('rounded-2xl px-4 py-3 text-sm leading-7 shadow-sm', isUser ? 'rounded-tl-md bg-brand-600 text-white' : 'rounded-tr-md border bg-[var(--bg-card)]')}>
                    <p className="whitespace-pre-wrap leading-8">{m.content}</p>
                  </div>

                  {/* Corrections */}
                  {!isUser && m.meta?.corrections?.length ? (
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[.06] p-3 text-xs">
                      <p className="mb-2 flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300"><Lightbulb className="h-4 w-4" /> اصلاح جمله‌ات</p>
                      <div className="space-y-2">
                        {m.meta.corrections.map((c, ci) => (
                          <div key={ci} className="rounded-xl bg-[var(--bg-card)] p-2.5">
                            <p className="font-bold text-amber-700 dark:text-amber-300">{c.titleFa}</p>
                            <p className="en-block mt-1 text-rose-500 line-through" dir="ltr">{c.wrong}</p>
                            <p className="en-block font-semibold text-accent-700 dark:text-accent-300" dir="ltr">✓ {c.correct}</p>
                            <p className="mt-1 leading-5 text-[var(--fg-muted)]">{c.explanationFa}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Suggested practice */}
                  {!isUser && m.meta?.suggestedPractice ? (
                    <Link href={m.meta.suggestedPractice.href} className="inline-flex items-center gap-2 rounded-xl bg-brand-500/10 px-3 py-2 text-xs font-bold text-brand-600 hover:bg-brand-500/20 dark:text-brand-300">
                      🎯 {m.meta.suggestedPractice.labelFa} <ArrowLeft className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}

                  {/* Follow-ups */}
                  {!isUser && m.meta?.followUps?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {m.meta.followUps.map((f, fi) => (
                        <button key={fi} onClick={() => ask(f)} className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px] font-semibold text-[var(--fg-muted)] transition hover:border-brand-400 hover:text-brand-600">
                          {f}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {!isUser && m.meta?.provider ? (
                    <p className="px-1 text-[10px] text-[var(--fg-subtle)]">{m.meta.provider === 'local' ? 'موتور آموزشی محلی LINGUA' : `مدل هوش مصنوعی: ${m.meta.provider}`}</p>
                  ) : null}
                </div>
              </motion.div>
            );
          })
        )}

        {sending ? (
          <div className="flex gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-white"><Bot className="h-4 w-4" /></span>
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tr-md border bg-[var(--bg-card)] px-4 py-3">
              {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-[var(--fg-subtle)]" style={{ animationDelay: `${d * 0.15}s` }} />)}
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Quick prompts while chatting */}
      {messages.length > 0 && !sending ? (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {quickPrompts.slice(0, 5).map((p, i) => (
            <button key={i} onClick={() => ask(p)} className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px] font-semibold text-[var(--fg-muted)] transition hover:border-brand-400 hover:text-brand-600">
              {p}
            </button>
          ))}
        </div>
      ) : null}

      {/* Composer */}
      <div className="mt-2 flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }}
          rows={1}
          dir="auto"
          placeholder="سؤالت را به فارسی یا انگلیسی بنویس… (Enter برای ارسال)"
          className="input max-h-32 min-h-[48px] flex-1 py-3"
          disabled={sending}
        />
        <button onClick={() => ask()} disabled={!input.trim() || sending} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white shadow transition hover:bg-brand-500 active:scale-95 disabled:opacity-40" title="ارسال">
          {sending ? <Spinner className="h-5 w-5" /> : <Send className="h-5 w-5 -scale-x-100" />}
        </button>
      </div>

      {/* History modal */}
      <Modal open={showHistory} onClose={() => setShowHistory(false)} title="گفتگوهای قبلی با معلم هوشمند" size="md">
        {sessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--fg-muted)]">هنوز گفتگویی نداشته‌ای.</p>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {sessions.map((s) => (
              <button key={s.id} onClick={() => openSession(s.id)} className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-right transition hover:border-brand-400', sessionId === s.id ? 'border-brand-500 bg-brand-500/[.06]' : 'bg-[var(--bg-soft)]')}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><MessageCircle className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{s.title}</p>
                  <p className="text-[11px] text-[var(--fg-muted)]">{timeAgoFa(s.updated_at)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
