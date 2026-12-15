import type { DB } from '@/lib/db';
import { safeJson } from '@/lib/db';
import { aiConfig, completeJson, completeText } from './provider';
import { detectErrors, autoCorrect } from './errors';
import { getSkillLevels, getUserStats } from '@/lib/learning/engine';

/**
 * AI Private Tutor
 * ────────────────
 * A language-learning assistant that:
 *   - knows the learner's level, mastery profile and error history
 *   - explains grammar in fluent Persian
 *   - generates level-matched examples
 *   - corrects the learner's English and explains why
 *   - answers questions about vocabulary, culture and exam prep
 *
 * When an LLM key is configured the tutor uses it with a rich learner-context
 * system prompt; otherwise a deterministic local tutor answers from the
 * platform's own grammar/vocab database — so the feature always works.
 */

export interface TutorContext {
  name: string;
  level: string;
  skills: Array<{ skill: string; score: number }>;
  topErrors: Array<{ code: string; titleFa: string; count: number }>;
  stats: { vocabMastered: number; vocabLearning: number; lessonsCompleted: number; streak: number; accuracy: number };
}

export interface TutorReply {
  answer: string;
  followUps: string[];
  corrections: Array<{ wrong: string; correct: string; titleFa: string; explanationFa: string }>;
  provider: string;
  suggestedPractice?: { labelFa: string; href: string } | null;
}

export function buildTutorContext(db: DB, userId: number): TutorContext | null {
  const user = db.prepare(`SELECT name, level FROM users WHERE id = ?`).get(userId) as { name: string; level: string } | undefined;
  if (!user) return null;
  const skills = getSkillLevels(db, userId).map((s) => ({ skill: s.skill, score: s.score }));
  const errs = db
    .prepare(`SELECT code, title_fa, count FROM error_patterns WHERE user_id = ? ORDER BY count DESC LIMIT 5`)
    .all(userId) as Array<{ code: string; title_fa: string; count: number }>;
  const stats = getUserStats(db, userId);
  return {
    name: user.name,
    level: user.level,
    skills,
    topErrors: errs.map((e) => ({ code: e.code, titleFa: e.title_fa, count: e.count })),
    stats: {
      vocabMastered: stats.vocabMastered,
      vocabLearning: stats.vocabLearning,
      lessonsCompleted: stats.lessonsCompleted,
      streak: stats.streak,
      accuracy: stats.accuracy,
    },
  };
}

export function buildTutorSystemPrompt(ctx: TutorContext): string {
  const weak = [...ctx.skills].sort((a, b) => a.score - b.score).slice(0, 2);
  const skillNames: Record<string, string> = {
    vocab: 'واژگان', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', reading: 'درک مطلب', pronunciation: 'تلفظ',
  };
  return [
    'You are "Lingua" — a warm, expert private English tutor inside LINGUA AI, built for Persian speakers.',
    'You ALWAYS explain in fluent, friendly Persian (فارسی روان) and write English examples in English.',
    `Learner profile: name=${ctx.name}; CEFR level=${ctx.level}; weekly streak=${ctx.stats.streak} days;`,
    `skills: ${ctx.skills.map((s) => `${s.skill}=${s.score}`).join(', ')};`,
    `weakest skills: ${weak.map((w) => `${skillNames[w.skill] || w.skill}(${w.score})`).join(', ')};`,
    `frequent errors: ${ctx.topErrors.map((e) => `${e.titleFa}×${e.count}`).join(' | ') || 'none yet'}.`,
    'Guidelines:',
    '- Be concise: 2–5 short paragraphs at most. Use clear structure (numbered points, examples).',
    '- Always adapt examples to the learner\'s CEFR level.',
    '- When the learner writes English, correct mistakes, explain WHY in Persian, and give a natural version.',
    '- Relate grammar differences to Persian when helpful (e.g., missing articles, third-person -s).',
    '- Never invent facts about the platform. End with one short follow-up practice suggestion.',
    'Return STRICT JSON: {"answer": string (markdown allowed), "follow_ups": string[] (2–3 short Persian follow-up questions),',
    '  "corrections": [{"wrong": string, "correct": string, "title_fa": string, "explanation_fa": string}]}',
  ].join('\n');
}

/** Deterministic local tutor — handles the most common intents using platform data. */
export function localTutorReply(db: DB, ctx: TutorContext, message: string): TutorReply {
  const text = message.trim();
  const lower = text.toLowerCase();

  // If the learner wrote English, provide correction + explanation
  const errors = detectErrors(text);
  if (errors.length > 0) {
    const { corrected } = autoCorrect(text);
    const lines: string[] = [];
    lines.push('جمله‌ات را بررسی کردم. چند نکته برایت دارم:');
    errors.forEach((e, i) => {
      lines.push(`${i + 1}. **${e.titleFa}** — «${e.wrong}» ← «${e.correct}»\n   ${e.explanationFa}`);
    });
    lines.push(`\nساختار طبیعی‌تر: «${corrected}»`);
    return {
      answer: lines.join('\n'),
      followUps: ['چرا این ساختار درست است؟', 'یک مثال دیگر از سطح من بده'],
      corrections: errors.map((e) => ({ wrong: e.wrong, correct: e.correct, titleFa: e.titleFa, explanationFa: e.explanationFa })),
      provider: 'local',
      suggestedPractice: { labelFa: 'تمرین گرامر مرتبط', href: '/grammar' },
    };
  }

  // Grammar topic question: match against grammar_topics keywords
  const topics = db.prepare(`SELECT slug, title_en, title_fa, cefr, summary_fa, explanation_fa, examples_json, common_errors_json FROM grammar_topics`).all() as Array<{
    slug: string; title_en: string; title_fa: string; cefr: string; summary_fa: string; explanation_fa: string; examples_json: string; common_errors_json: string;
  }>;
  const matched = topics.find((t) => {
    const en = t.title_en.toLowerCase();
    const keywords = en.split(/[^a-z]+/).filter((w) => w.length > 3);
    return keywords.some((k) => lower.includes(k)) || text.includes(t.title_fa.split(' ')[0]);
  });
  if (matched) {
    const examples = safeJson<Array<{ en: string; fa: string }>>(matched.examples_json, []);
    const errs = safeJson<Array<{ wrong: string; right: string; whyFa: string }>>(matched.common_errors_json, []);
    const parts: string[] = [];
    parts.push(`**${matched.title_fa}** (${matched.title_en} — سطح ${matched.cefr})\n${matched.summary_fa || matched.explanation_fa}`);
    if (matched.explanation_fa && matched.explanation_fa !== matched.summary_fa) parts.push(matched.explanation_fa);
    if (examples.length) {
      parts.push('**مثال‌ها:**\n' + examples.slice(0, 4).map((e) => `- ${e.en}\n  ${e.fa}`).join('\n'));
    }
    if (errs.length) {
      parts.push('**خطاهای رایج فارسی‌زبانان:**\n' + errs.slice(0, 3).map((e) => `- ❌ ${e.wrong} → ✅ ${e.right}\n  ${e.whyFa}`).join('\n'));
    }
    return {
      answer: parts.join('\n\n'),
      followUps: [`یک تمرین برای ${matched.title_fa} بده`, 'تفاوتش با فارسی چیست؟', 'یک مثال در سطح من بگو'],
      corrections: [],
      provider: 'local',
      suggestedPractice: { labelFa: `درس ${matched.title_fa}`, href: `/grammar/${matched.slug}` },
    };
  }

  // Vocabulary question: match words in DB
  const words = text.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
  if (words.length) {
    for (const w of words) {
      const v = db.prepare(`SELECT * FROM vocabulary WHERE lower(word) = lower(?) LIMIT 1`).get(w) as
        | { word: string; ipa: string; meaning_fa: string; definition_en: string; example_en: string; example_fa: string; synonyms_json: string; antonyms_json: string; family_json: string; level: string }
        | undefined;
      if (v) {
        const syn = safeJson<string[]>(v.synonyms_json, []);
        const ant = safeJson<string[]>(v.antonyms_json, []);
        const fam = safeJson<string[]>(v.family_json, []);
        const parts = [
          `**${v.word}** ${v.ipa ? `/${v.ipa}/` : ''}\nمعنی: ${v.meaning_fa}`,
          v.definition_en ? `تعریف انگلیسی: ${v.definition_en}` : '',
          v.example_en ? `مثال: ${v.example_en}\n${v.example_fa}` : '',
          syn.length ? `مترادف: ${syn.join(', ')}` : '',
          ant.length ? `متضاد: ${ant.join(', ')}` : '',
          fam.length ? `خانوادهٔ واژه: ${fam.join(', ')}` : '',
        ].filter(Boolean);
        return {
          answer: parts.join('\n\n'),
          followUps: ['یک جمله با این واژه بساز', 'تفاوتش با مترادف‌هایش چیست؟'],
          corrections: [],
          provider: 'local',
          suggestedPractice: { labelFa: 'تمرین این واژه در واژگان', href: '/vocabulary' },
        };
      }
    }
  }

  // Default: study guidance based on profile
  const weak = [...ctx.skills].sort((a, b) => a.score - b.score)[0];
  const skillNames: Record<string, string> = {
    vocab: 'واژگان', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', reading: 'درک مطلب', pronunciation: 'تلفظ',
  };
  const weakFa = weak ? skillNames[weak.skill] || weak.skill : 'واژگان';
  const answer = [
    `سلام ${ctx.name}! من معلم هوشمند تو هستم. سطح فعلی‌ات **${ctx.level}** است و ${ctx.stats.streak} روز است که پیوسته تمرین می‌کنی. 💪`,
    weak ? `ضعیف‌ترین مهارت فعلی‌ات **${weakFa}** (امتیاز ${Math.round(weak.score)} از ۱۰۰) است؛ پیشنهاد می‌کنم امروز روی آن تمرکز کنی.` : '',
    'می‌توانی از من بخواهی:',
    '- یک موضوع گرامری را به فارسی توضیح دهم (مثلاً «حال ساده را توضیح بده»)',
    '- معنی و مثال یک واژه را بگویم (مثلاً «معنی reliable چیست؟»)',
    '- جملهٔ انگلیسی‌ات را تصحیح کنم (کافی است انگلیسی بنویسی)',
    weak ? `یا همین حالا تمرین ${weakFa} را شروع کن.` : '',
  ].filter(Boolean).join('\n');
  return {
    answer,
    followUps: ['حال ساده را توضیح بده', 'معنی reliable چیست؟', 'امروز چه تمرینی برایم مناسب است؟'],
    corrections: [],
    provider: 'local',
    suggestedPractice: weak ? { labelFa: `تمرین ${weakFa}`, href: '/practice' } : null,
  };
}

/** Ask the tutor. Uses LLM when configured, otherwise the local engine. */
export async function askTutor(args: {
  db: DB;
  userId: number;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<TutorReply> {
  const { db, userId, message, history } = args;
  const ctx = buildTutorContext(db, userId);
  if (!ctx) {
    return { answer: 'حساب کاربری پیدا نشد.', followUps: [], corrections: [], provider: 'local' };
  }
  const local = localTutorReply(db, ctx, message);

  if (aiConfig().configured) {
    const messages = [
      { role: 'system' as const, content: buildTutorSystemPrompt(ctx) },
      ...history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
      { role: 'user' as const, content: message },
    ];
    const { data } = await completeJson<{ answer?: string; follow_ups?: string[]; corrections?: TutorReply['corrections'] }>(messages, {
      temperature: 0.5, maxTokens: 900, purpose: 'tutor',
    });
    if (data?.answer) {
      // merge deterministic rule-based corrections with LLM output
      const merged = [...(data.corrections || [])];
      for (const e of local.corrections) {
        if (!merged.some((c) => c.wrong.toLowerCase() === e.wrong.toLowerCase())) merged.push(e);
      }
      return {
        answer: data.answer,
        followUps: Array.isArray(data.follow_ups) ? data.follow_ups.slice(0, 4) : local.followUps,
        corrections: merged,
        provider: aiConfig().provider,
        suggestedPractice: local.suggestedPractice ?? null,
      };
    }
  }
  return local;
}

/** Generate a simple practice set for a grammar topic (local generator). */
export function generatePracticeForTopic(db: DB, topicSlug: string, count = 4): Array<{ prompt: string; options: string[]; answer: string; explanationFa: string }> {
  const topic = db.prepare(`SELECT * FROM grammar_topics WHERE slug = ?`).get(topicSlug) as
    | { slug: string; title_fa: string; examples_json: string; rules_json: string; common_errors_json: string }
    | undefined;
  if (!topic) return [];
  const errors = safeJson<Array<{ wrong: string; right: string; whyFa: string }>>(topic.common_errors_json, []);
  const out: Array<{ prompt: string; options: string[]; answer: string; explanationFa: string }> = [];
  for (const e of errors.slice(0, count)) {
    out.push({
      prompt: `کدام جمله درست است؟`,
      options: shuffleDeterministic([e.wrong, e.right]),
      answer: e.right,
      explanationFa: e.whyFa,
    });
  }
  return out;
}

function shuffleDeterministic<T>(arr: T[]): T[] {
  // keep stable order but ensure both options exist
  return [...new Set(arr)];
}

export async function tutorFreeform(prompt: string): Promise<string | null> {
  if (!aiConfig().configured) return null;
  const { text } = await completeText([{ role: 'user', content: prompt }], { purpose: 'freeform', maxTokens: 400 });
  return text;
}
