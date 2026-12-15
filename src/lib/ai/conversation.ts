import type { DB } from '@/lib/db';
import { uid } from '@/lib/utils';
import { aiConfig, completeJson } from './provider';
import { detectErrors, autoCorrect, recordErrorPatterns, type DetectedError } from './errors';
import { getScenario, type Scenario } from './scenarios';

/**
 * Conversation Engine
 * ───────────────────
 * Runs a role-play between the learner and an AI persona.
 *
 *  • Local mode (no API key): evaluates the learner's reply against the
 *    scenario's expected keywords and advances the dialogue graph. Produces
 *    full feedback: corrections, a more natural alternative, grammar tips.
 *  • LLM mode (API key configured): the scenario becomes the system prompt;
 *    the model plays the persona freely and returns structured JSON with a
 *    reply + corrections. On any provider failure we transparently fall back
 *    to the local engine so the product never breaks.
 */

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
  translationFa?: string | null;
  corrections?: DetectedError[];
  feedbackFa?: string | null;
}

export interface CoachFeedback {
  corrected: string;
  natural: string;
  errors: DetectedError[];
  feedbackFa: string;
  matched: boolean;
  score: number;
}

export interface ConversationReply {
  reply: string;
  translationFa: string;
  corrections: DetectedError[];
  feedbackFa: string;
  suggestions: string[];
  stepIndex: number;
  finished: boolean;
  turnScore: number;
  nameReplaced: boolean;
  provider: string;
}

function fillName(text: string, name?: string | null): string {
  if (!name) return text.replace(/\{name\}/g, 'there');
  return text.replace(/\{name\}/g, name);
}

function normalizeReply(text: string): string {
  return text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z'\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Score a learner utterance: keyword match + length + correctness. */
export function scoreUtterance(text: string, keywords: string[], errors: DetectedError[]): { matched: boolean; score: number } {
  const norm = normalizeReply(text);
  const words = norm.split(' ').filter(Boolean);
  const matched = keywords.some((k) => {
    const kn = normalizeReply(k);
    if (!kn) return false;
    if (kn.includes(' ')) return norm.includes(kn);
    return words.includes(kn);
  });
  let score = 40;
  if (matched) score += 30;
  if (words.length >= 4) score += 10;
  if (words.length >= 8) score += 10;
  if (errors.length === 0) score += 15;
  else score -= Math.min(30, errors.length * 10);
  return { matched, score: Math.max(0, Math.min(100, score)) };
}

/** Local deterministic reply for a scenario step. */
export function localConversationReply(
  scenario: Scenario,
  stepIndex: number,
  userText: string,
  name?: string | null,
): ConversationReply {
  const errors = detectErrors(userText);
  const { corrected } = autoCorrect(userText);
  const step = scenario.steps[stepIndex];

  if (!step) {
    return {
      reply: fillName(scenario.closing.say, name),
      translationFa: fillName(scenario.closing.sayFa, name),
      corrections: errors,
      feedbackFa: errors.length ? buildFeedbackFa(errors, corrected) : 'عالی بود! مکالمه را کامل کردی. 🎉',
      suggestions: [],
      stepIndex,
      finished: true,
      turnScore: errors.length ? 75 : 95,
      nameReplaced: true,
      provider: 'local',
    };
  }

  const { matched, score } = scoreUtterance(userText, step.keywords, errors);
  const nextStep = scenario.steps[stepIndex + 1];
  const isLast = !nextStep;

  let reply: string;
  let translationFa: string;
  if (matched || userText.split(/\s+/).length >= 6) {
    // accept the answer: move on to the next step (or closing)
    if (nextStep) {
      reply = fillName(nextStep.say, name);
      translationFa = fillName(nextStep.sayFa, name);
    } else {
      reply = fillName(scenario.closing.say, name);
      translationFa = fillName(scenario.closing.sayFa, name);
    }
  } else {
    // gently nudge: retry line for this step, offer suggestions
    reply = step.retry ? fillName(step.retry, name) : fillName(nextStep?.say || scenario.closing.say, name);
    translationFa = step.retryFa ? fillName(step.retryFa, name) : fillName(nextStep?.sayFa || scenario.closing.sayFa, name);
  }

  const natural = step.suggestions[0] || corrected;
  const feedbackParts: string[] = [];
  if (errors.length) {
    feedbackParts.push(buildFeedbackFa(errors, corrected));
  } else if (!matched) {
    feedbackParts.push(`پاسخ خوبی بود، اما می‌توانی از یکی از عبارت‌های پیشنهادی استفاده کنی: «${step.suggestions[0]}»`);
  } else if (score >= 85) {
    feedbackParts.push('پاسخ طبیعی و درست بود. آفرین! ✨');
  } else {
    feedbackParts.push('درست بود! برای طبیعی‌تر شدن می‌توانی این‌طور بگویی: «' + natural + '»');
  }

  return {
    reply,
    translationFa,
    corrections: errors,
    feedbackFa: feedbackParts.join(' '),
    suggestions: matched ? nextStep?.suggestions ?? [] : step.suggestions,
    stepIndex: matched || userText.split(/\s+/).length >= 6 ? stepIndex + 1 : stepIndex,
    finished: matched || userText.split(/\s+/).length >= 6 ? isLast : false,
    turnScore: score,
    nameReplaced: true,
    provider: 'local',
  };
}

function buildFeedbackFa(errors: DetectedError[], corrected: string): string {
  const first = errors[0];
  const rest = errors.length > 1 ? ` (${errors.length - 1} نکتهٔ دیگر هم هست)` : '';
  return `یک نکته: ${first.titleFa}. ${first.explanationFa}${rest} شکل درست: «${corrected}»`;
}

/** System prompt for the LLM persona. */
export function buildPersonaPrompt(scenario: Scenario, level: string, name?: string | null): string {
  return [
    'You are an English conversation partner inside LINGUA AI, an English learning platform for Persian speakers.',
    `Role-play scenario: "${scenario.titleEn}". You play ${scenario.personaName}, ${scenario.personaRoleFa}.`,
    `The learner is at CEFR level ${level}. Their name is ${name || 'the learner'}.`,
    `Learner goal: ${scenario.goalFa}.`,
    'Rules:',
    '- Reply ONLY in natural, level-appropriate English (1–3 short sentences), staying in character.',
    '- Keep the conversation moving: ask one follow-up question each turn.',
    '- Return STRICT JSON: {"reply": string, "translation_fa": string (Persian translation of the reply),',
    '  "feedback_fa": string (short Persian coaching note about the learner\'s last message: grammar, word choice, naturalness),',
    '  "corrections": [{"wrong": string, "correct": string, "title_fa": string, "explanation_fa": string}],',
    '  "natural": string (a more natural version of the learner\'s sentence, if useful),',
    '  "suggestions": string[] (2–3 short English phrases the learner could say next), "finished": boolean }',
    '- The feedback and explanations must be in fluent Persian; the reply and suggestions in English.',
  ].join('\n');
}

interface LlmTurn {
  reply?: string;
  translation_fa?: string;
  feedback_fa?: string;
  corrections?: Array<{ wrong?: string; correct?: string; title_fa?: string; explanation_fa?: string }>;
  natural?: string;
  suggestions?: string[];
  finished?: boolean;
}

/**
 * Produce the next assistant turn for a conversation session.
 * Uses the configured LLM when available, otherwise the local dialogue graph.
 */
export async function generateConversationReply(args: {
  scenario: Scenario;
  stepIndex: number;
  history: ConversationTurn[];
  userText: string;
  level: string;
  name?: string | null;
}): Promise<ConversationReply> {
  const { scenario, stepIndex, history, userText, level, name } = args;
  const cfg = aiConfig();
  let provider = 'local';

  // Always run local analysis for deterministic corrections (used as fallback / merge)
  const local = localConversationReply(scenario, stepIndex, userText, name);

  if (cfg.configured) {
    try {
      const messages = [
        { role: 'system' as const, content: buildPersonaPrompt(scenario, level, name) },
        ...history.slice(-10).map((t) => ({ role: (t.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant', content: t.content })),
        { role: 'user' as const, content: userText },
      ];
      const { data } = await completeJson<LlmTurn>(messages, { temperature: 0.8, maxTokens: 800, purpose: 'conversation' });
      if (data && typeof data.reply === 'string' && data.reply.trim()) {
        provider = cfg.provider;
        const corrections: DetectedError[] = [
          ...(Array.isArray(data.corrections) ? data.corrections.map((c) => ({
            code: 'llm',
            titleFa: c.title_fa || 'اصلاح جمله',
            explanationFa: c.explanation_fa || '',
            wrong: c.wrong || '',
            correct: c.correct || '',
            severity: 'medium' as const,
          })) : []),
          ...local.corrections.filter((lc) => !Array.isArray(data.corrections) || !data.corrections.some((c) => c.wrong && lc.wrong.toLowerCase().includes(c.wrong.toLowerCase()))),
        ];
        return {
          reply: data.reply.trim(),
          translationFa: data.translation_fa || '',
          corrections,
          feedbackFa: data.feedback_fa || local.feedbackFa,
          suggestions: Array.isArray(data.suggestions) && data.suggestions.length ? data.suggestions.slice(0, 3) : local.suggestions,
          stepIndex: data.finished ? scenario.steps.length : Math.min(scenario.steps.length, local.stepIndex + 1),
          finished: Boolean(data.finished),
          turnScore: local.turnScore,
          nameReplaced: true,
          provider,
        };
      }
    } catch {
      /* fall through to local */
    }
  }
  return { ...local, provider };
}

/** Create a conversation session and its first assistant turn. */
export function startConversation(db: DB, userId: number, scenarioId: string, name?: string | null): { sessionId: string; scenario: Scenario; opening: ConversationTurn } {
  const scenario = getScenario(scenarioId) || (getScenario('introducing-yourself') as Scenario);
  const sessionId = uid('conv_');
  db.prepare(`INSERT INTO conversation_sessions (id, user_id, scenario_id, persona_id, status, started_at) VALUES (?, ?, ?, 'default', 'active', ?)`).run(
    sessionId, userId, scenario.id, new Date().toISOString(),
  );
  const opening: ConversationTurn = {
    role: 'assistant',
    content: fillName(scenario.opening.say, name),
    translationFa: fillName(scenario.opening.sayFa, name),
  };
  db.prepare(`INSERT INTO conversation_messages (session_id, role, content, translation_fa) VALUES (?, 'assistant', ?, ?)`).run(
    sessionId, opening.content, opening.translationFa ?? null,
  );
  return { sessionId, scenario, opening };
}

/** Persist a user turn + assistant reply and update session counters. */
export function saveConversationTurn(
  db: DB,
  sessionId: string,
  userText: string,
  reply: ConversationReply,
): void {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO conversation_messages (session_id, role, content, corrections_json, created_at) VALUES (?, 'user', ?, ?, ?)`).run(
    sessionId, userText, JSON.stringify(reply.corrections), now,
  );
  db.prepare(
    `INSERT INTO conversation_messages (session_id, role, content, translation_fa, feedback_fa, created_at) VALUES (?, 'assistant', ?, ?, ?, ?)`,
  ).run(sessionId, reply.reply, reply.translationFa || null, reply.feedbackFa || null, now);
  db.prepare(`UPDATE conversation_sessions SET turns = turns + 2, score = ROUND((score * (turns) + ?) / (turns + 2), 1) WHERE id = ?`).run(reply.turnScore, sessionId);
}

/** Record error patterns from conversation corrections. */
export function registerConversationErrors(db: DB, userId: number, corrections: DetectedError[]): void {
  recordErrorPatterns(db, userId, corrections);
}

export interface ConversationReport {
  sessionId: string;
  scenarioId: string;
  scenarioTitleFa: string;
  turns: number;
  score: number;
  strengthsFa: string[];
  improvementsFa: string[];
  topErrors: DetectedError[];
  correctedSummary: string;
  transcript: Array<{ role: string; content: string; translationFa?: string | null; feedbackFa?: string | null; corrections?: DetectedError[] }>;
}

/** Build the end-of-conversation report. */
export function buildConversationReport(db: DB, sessionId: string): ConversationReport | null {
  const session = db.prepare(`SELECT * FROM conversation_sessions WHERE id = ?`).get(sessionId) as
    | { id: string; scenario_id: string; turns: number; score: number; feedback_json: string | null }
    | undefined;
  if (!session) return null;
  const scenario = getScenario(session.scenario_id);
  const msgs = db
    .prepare(`SELECT role, content, translation_fa, feedback_fa, corrections_json FROM conversation_messages WHERE session_id = ? ORDER BY id`)
    .all(sessionId) as Array<{ role: string; content: string; translation_fa: string | null; feedback_fa: string | null; corrections_json: string }>;

  const userMsgs = msgs.filter((m) => m.role === 'user');
  const errorCounts = new Map<string, { count: number; err: DetectedError }>();
  let totalWords = 0;
  let cleanTurns = 0;
  for (const m of userMsgs) {
    totalWords += m.content.split(/\s+/).filter(Boolean).length;
    let corr: DetectedError[] = [];
    try {
      corr = JSON.parse(m.corrections_json || '[]');
    } catch {
      corr = [];
    }
    if (!corr.length) cleanTurns += 1;
    for (const c of corr) {
      const key = c.code || c.titleFa;
      const prev = errorCounts.get(key);
      if (prev) prev.count += 1;
      else errorCounts.set(key, { count: 1, err: c });
    }
  }

  const avgLen = userMsgs.length ? totalWords / userMsgs.length : 0;
  const accuracyRate = userMsgs.length ? cleanTurns / userMsgs.length : 0;
  const strengthsFa: string[] = [];
  const improvementsFa: string[] = [];

  if (userMsgs.length === 0) {
    strengthsFa.push('جلسه شروع شد؛ دفعهٔ بعد چند جمله پاسخ بده تا تحلیل دقیق‌تری بگیری.');
  }
  if (avgLen >= 7) strengthsFa.push('جمله‌هایت نسبتاً کامل و مفصل بود؛ این نشانهٔ روانی خوب است.');
  if (avgLen > 0 && avgLen < 4) improvementsFa.push('سعی کن جمله‌ها را کامل‌تر بگویی؛ حداقل ۵ تا ۷ کلمه در هر پاسخ.');
  if (accuracyRate >= 0.7) strengthsFa.push('در بیشتر پاسخ‌ها ساختار درستی داشتی.');
  if (accuracyRate < 0.7 && userMsgs.length > 0) improvementsFa.push('چند ساختار گرامری نیاز به تمرین دارد؛ نکته‌های زیر را مرور کن.');
  if (userMsgs.length >= scenario?.steps.length! ) strengthsFa.push('همهٔ مراحل سناریو را با موفقیت طی کردی! 🎯');
  if (totalWords >= 40) strengthsFa.push('واژگان متنوعی به کار بردی و مکالمه را پیش بردی.');

  const topErrors = [...errorCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5).map((e) => e.err);
  for (const e of topErrors) improvementsFa.push(`${e.titleFa}: ${e.explanationFa}`);

  const transcript = msgs.map((m) => ({
    role: m.role,
    content: m.content,
    translationFa: m.translation_fa,
    feedbackFa: m.feedback_fa,
    corrections: (() => {
      try {
        return JSON.parse(m.corrections_json || '[]') as DetectedError[];
      } catch {
        return [];
      }
    })(),
  }));

  const finalScore = Math.round(session.score || 0);
  const report: ConversationReport = {
    sessionId,
    scenarioId: session.scenario_id,
    scenarioTitleFa: scenario?.titleFa || '',
    turns: Math.floor(session.turns / 2),
    score: finalScore,
    strengthsFa,
    improvementsFa: improvementsFa.slice(0, 6),
    topErrors,
    correctedSummary: userMsgs.map((m) => autoCorrect(m.content).corrected).join(' '),
    transcript,
  };

  db.prepare(`UPDATE conversation_sessions SET status = 'completed', ended_at = ?, feedback_json = ?, score = ? WHERE id = ?`).run(
    new Date().toISOString(), JSON.stringify(report), finalScore, sessionId,
  );
  return report;
}
