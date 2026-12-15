/**
 * LINGUA AI — Smart Placement Test
 * 7 stages: vocabulary, grammar, reading, listening, conversation, pronunciation, sentence building.
 * Questions carry a CEFR difficulty; scoring maps performance to a CEFR level.
 */
export interface PlacementQuestion {
  id: string;
  stage: PlacementStage;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  kind: 'mcq' | 'build' | 'listen' | 'speak' | 'reading';
  prompt: string;
  promptFa?: string;
  passage?: string;
  passageFa?: string;
  options?: string[];
  answer?: string;
  answerIndex?: number;
  tokens?: string[];
  audioText?: string;
  explanationFa?: string;
}

export type PlacementStage = 'vocab' | 'grammar' | 'reading' | 'listening' | 'conversation' | 'pronunciation' | 'writing';

export const PLACEMENT_STAGES: Array<{ id: PlacementStage; titleFa: string; descriptionFa: string; icon: string; minutes: number }> = [
  { id: 'vocab', titleFa: 'واژگان', descriptionFa: 'میزان دایرهٔ واژگان انگلیسی‌ات را می‌سنجیم', icon: 'languages', minutes: 2 },
  { id: 'grammar', titleFa: 'گرامر', descriptionFa: 'درک ساختارهای گرامری از ساده تا پیشرفته', icon: 'spell-check', minutes: 2 },
  { id: 'reading', titleFa: 'درک مطلب', descriptionFa: 'خواندن یک متن کوتاه و پاسخ به سؤال‌ها', icon: 'book-open', minutes: 1.5 },
  { id: 'listening', titleFa: 'شنیداری', descriptionFa: 'گوش دادن و تشخیص واژه و معنا', icon: 'headphones', minutes: 1.5 },
  { id: 'conversation', titleFa: 'مکالمه', descriptionFa: 'پاسخ کتبی به موقعیت‌های واقعی گفتگو', icon: 'messages-square', minutes: 1.5 },
  { id: 'pronunciation', titleFa: 'تلفظ', descriptionFa: 'خواندن جمله با صدای بلند و سنجش تلفظ', icon: 'audio-lines', minutes: 1.5 },
  { id: 'writing', titleFa: 'ساخت جمله', descriptionFa: 'مرتب کردن واژه‌ها برای ساخت جملهٔ درست', icon: 'pen-line', minutes: 1.5 },
];

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  // ── Vocabulary (6) ────────────────────────────────────────────────────────
  { id: 'pv1', stage: 'vocab', cefr: 'A1', kind: 'mcq', prompt: 'معنی واژهٔ «apple» کدام است؟', options: ['سیب', 'پرتقال', 'موز', 'هلو'], answerIndex: 0, answer: 'سیب', explanationFa: 'apple یعنی سیب.' },
  { id: 'pv2', stage: 'vocab', cefr: 'A2', kind: 'mcq', prompt: 'معنی واژهٔ «luggage» کدام است؟', options: ['بلیت', 'چمدان و بار', 'گذرنامه', 'صندلی'], answerIndex: 1, answer: 'چمدان و بار', explanationFa: 'luggage یعنی چمدان و بار سفر.' },
  { id: 'pv3', stage: 'vocab', cefr: 'B1', kind: 'mcq', prompt: 'معنی واژهٔ «reliable» کدام است؟', options: ['سریع', 'قابل اعتماد', 'گران', 'خسته'], answerIndex: 1, answer: 'قابل اعتماد', explanationFa: 'reliable یعنی کسی که می‌توان به او اعتماد کرد.' },
  { id: 'pv4', stage: 'vocab', cefr: 'B2', kind: 'mcq', prompt: 'معنی واژهٔ «significant» کدام است؟', options: ['کم‌اهمیت', 'چشمگیر و مهم', 'ساده', 'موقت'], answerIndex: 1, answer: 'چشمگیر و مهم', explanationFa: 'significant یعنی مهم و قابل توجه.' },
  { id: 'pv5', stage: 'vocab', cefr: 'C1', kind: 'mcq', prompt: 'معنی واژهٔ «mitigate» کدام است؟', options: ['تشدید کردن', 'کاهش دادن شدت', 'پیش‌بینی کردن', 'تأیید کردن'], answerIndex: 1, answer: 'کاهش دادن شدت', explanationFa: 'mitigate یعنی شدت چیزی بد را کم کردن.' },
  { id: 'pv6', stage: 'vocab', cefr: 'C2', kind: 'mcq', prompt: 'معنی واژهٔ «ubiquitous» کدام است؟', options: ['کم‌یاب', 'همه‌جا حاضر', 'زودگذر', 'مبهم'], answerIndex: 1, answer: 'همه‌جا حاضر', explanationFa: 'ubiquitous یعنی در همه‌جا حاضر.' },

  // ── Grammar (7) ───────────────────────────────────────────────────────────
  { id: 'pg1', stage: 'grammar', cefr: 'A1', kind: 'mcq', prompt: 'She ___ my sister.', options: ['am', 'is', 'are', 'be'], answerIndex: 1, answer: 'is', explanationFa: 'برای she از is استفاده می‌شود.' },
  { id: 'pg2', stage: 'grammar', cefr: 'A2', kind: 'mcq', prompt: 'I ___ to the cinema last night.', options: ['go', 'went', 'gone', 'goes'], answerIndex: 1, answer: 'went', explanationFa: 'گذشتهٔ سادهٔ go می‌شود went.' },
  { id: 'pg3', stage: 'grammar', cefr: 'A2', kind: 'mcq', prompt: 'He ___ like coffee.', options: ["don't", "doesn't", "isn't", 'not'], answerIndex: 1, answer: "doesn't", explanationFa: 'برای منفی سوم‌شخص مفرد از doesn’t استفاده می‌شود.' },
  { id: 'pg4', stage: 'grammar', cefr: 'B1', kind: 'mcq', prompt: 'We have lived here ___ 2019.', options: ['for', 'since', 'from', 'in'], answerIndex: 1, answer: 'since', explanationFa: '2019 نقطهٔ شروع است، پس since.' },
  { id: 'pg5', stage: 'grammar', cefr: 'B2', kind: 'mcq', prompt: 'If I had known the answer, I ___ it.', options: ['would say', 'would have said', 'said', 'will say'], answerIndex: 1, answer: 'would have said', explanationFa: 'شرطی نوع سوم: If + had + p.p, would have + p.p.' },
  { id: 'pg6', stage: 'grammar', cefr: 'C1', kind: 'mcq', prompt: 'It is essential that every student ___ on time.', options: ['is', 'be', 'was', 'being'], answerIndex: 1, answer: 'be', explanationFa: 'وجه التزامی رسمی: It is essential that … be.' },
  { id: 'pg7', stage: 'grammar', cefr: 'C2', kind: 'mcq', prompt: 'Under no circumstances ___ share your password.', options: ['you should', 'should you', 'you will', 'do you'], answerIndex: 1, answer: 'should you', explanationFa: 'با قید منفی در ابتدای جمله وارونگی رخ می‌دهد: should you.' },

  // ── Reading (2 questions on one passage) ──────────────────────────────────
  {
    id: 'pr1', stage: 'reading', cefr: 'B1', kind: 'reading',
    prompt: 'What was the main reason the new library became popular?',
    passage: 'Last year, a new public library opened in the city center. It offers free internet, quiet study rooms and a large collection of English books. Within a month, more than 2,000 people had registered as members. Many students say the library is a peaceful place to practice English with friends.',
    passageFa: 'سال گذشته کتابخانهٔ عمومی جدیدی در مرکز شهر افتتاح شد. این کتابخانه اینترنت رایگان، اتاق‌های مطالعهٔ آرام و مجموعهٔ بزرگی از کتاب‌های انگلیسی ارائه می‌دهد. ظرف یک ماه بیش از ۲۰۰۰ نفر عضو شدند. بسیاری از دانش‌آموزان می‌گویند کتابخانه مکان آرامی برای تمرین انگلیسی با دوستان است.',
    options: ['It is open only for students', 'It offers free resources and a quiet place to study', 'It sells cheap English books', 'It has a large café'],
    answerIndex: 1, answer: 'It offers free resources and a quiet place to study',
    explanationFa: 'متن می‌گوید اینترنت رایگان، اتاق‌های مطالعهٔ آرام و کتاب‌های انگلیسی دارد و دانش‌آموزان آن را مکانی آرام می‌دانند.',
  },
  {
    id: 'pr2', stage: 'reading', cefr: 'B1', kind: 'reading',
    prompt: 'According to the passage, what do many students do at the library?',
    passage: 'Last year, a new public library opened in the city center. It offers free internet, quiet study rooms and a large collection of English books. Within a month, more than 2,000 people had registered as members. Many students say the library is a peaceful place to practice English with friends.',
    options: ['They buy books online', 'They practice English with friends', 'They teach English classes', 'They work at the café'],
    answerIndex: 1, answer: 'They practice English with friends',
    explanationFa: 'در متن آمده: the library is a peaceful place to practice English with friends.',
  },

  // ── Listening (3) ─────────────────────────────────────────────────────────
  { id: 'pl1', stage: 'listening', cefr: 'A2', kind: 'listen', prompt: 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.', audioText: 'Yesterday I bought a new ticket for the train.', options: ['ticket', 'jacket', 'pocket', 'basket'], answerIndex: 0, answer: 'ticket', explanationFa: 'ticket یعنی بلیت.' },
  { id: 'pl2', stage: 'listening', cefr: 'B1', kind: 'listen', prompt: 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.', audioText: 'The teacher encouraged us to speak more confidently.', options: ['encouraged', 'discouraged', 'provided', 'increased'], answerIndex: 0, answer: 'encouraged', explanationFa: 'encouraged یعنی تشویق کرد.' },
  { id: 'pl3', stage: 'listening', cefr: 'B2', kind: 'listen', prompt: 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.', audioText: 'The results demonstrate a significant improvement in listening skills.', options: ['demonstrate', 'dominate', 'decorate', 'estimate'], answerIndex: 0, answer: 'demonstrate', explanationFa: 'demonstrate یعنی نشان دادن.' },

  // ── Conversation (2 open-ended prompts) ──────────────────────────────────────
  {
    id: 'pc1', stage: 'conversation', cefr: 'A2', kind: 'speak',
    prompt: 'Introduce yourself in 2–3 English sentences: your name, your city and what you do.',
    promptFa: 'در ۲ تا ۳ جملهٔ انگلیسی خودت را معرفی کن: نام، شهر و شغلت.',
    explanationFa: 'باید نام، شهر و شغل خود را در قالب جمله‌های انگلیسی کامل بگویی. مثال: My name is Ali. I am from Tehran. I am a student.',
  },
  {
    id: 'pc2', stage: 'conversation', cefr: 'B1', kind: 'speak',
    prompt: 'A friend asks: “What did you do last weekend?” Answer in 2–3 full English sentences.',
    promptFa: 'دوستی می‌پرسد: «آخر هفتهٔ گذشته چه کردی؟» در ۲ تا ۳ جملهٔ انگلیسی کامل پاسخ بده.',
    explanationFa: 'پاسخ باید با زمان گذشته و فعل‌های گذشته همراه با جزئیات باشد. مثال: Last weekend I visited my family. We had lunch together and watched a movie.',
  },

  // ── Pronunciation (2 read-aloud) ──────────────────────────────────────────
  {
    id: 'pp1', stage: 'pronunciation', cefr: 'A2', kind: 'speak',
    prompt: 'This is my favorite book about the weather.',
    promptFa: 'این جمله را واضح و با صدای بلند بخوان (روی صدای th تمرکز کن).',
    answer: 'This is my favorite book about the weather.',
    explanationFa: 'در this و weather صدای /ð/ با نوک زبان بین دندان‌ها تلفظ می‌شود.',
  },
  {
    id: 'pp2', stage: 'pronunciation', cefr: 'B1', kind: 'speak',
    prompt: 'I think three students will work on the project.',
    promptFa: 'این جمله را واضح و با صدای بلند بخوان (روی th و w تمرکز کن).',
    answer: 'I think three students will work on the project.',
    explanationFa: 'در think و three صدای /θ/ و در work صدای /w/ با لب‌های گرد تلفظ می‌شود.',
  },

  // ── Sentence building (4) ───────────────────────────────────────────────────
  { id: 'pw1', stage: 'writing', cefr: 'A1', kind: 'build', prompt: 'جملهٔ درست را بساز', tokens: ['is', 'This', 'my', 'house'], answer: 'This is my house', explanationFa: 'ترتیب درست: This is my house (این خانهٔ من است).' },
  { id: 'pw2', stage: 'writing', cefr: 'A2', kind: 'build', prompt: 'جملهٔ درست را بساز', tokens: ['went', 'I', 'yesterday', 'to', 'school'], answer: 'I went to school yesterday', explanationFa: 'ترتیب درست: I went to school yesterday.' },
  { id: 'pw3', stage: 'writing', cefr: 'B1', kind: 'build', prompt: 'جملهٔ درست را بساز', tokens: ['studied', 'have', 'I', 'for', 'English', 'three', 'years'], answer: 'I have studied English for three years', explanationFa: 'ترتیب درست: I have studied English for three years.' },
  { id: 'pw4', stage: 'writing', cefr: 'B2', kind: 'build', prompt: 'جملهٔ درست را بساز', tokens: ['would', 'If', 'I', 'I', 'more', 'had', 'money', 'travel', 'the', 'world'], answer: 'If I had more money I would travel the world', explanationFa: 'ترتیب درست: If I had more money, I would travel the world (شرطی نوع دوم).' },
];

export const PLACEMENT_BY_STAGE = PLACEMENT_STAGES.map((s) => ({
  ...s,
  questions: PLACEMENT_QUESTIONS.filter((q) => q.stage === s.id),
}));

/** CEFR → score mapping used for placement results. */
export const CEFR_SCORES: Record<string, number> = { A1: 12, A2: 30, B1: 48, B2: 64, C1: 80, C2: 93 };

/**
 * Evaluate a completed placement test.
 * `answers` maps questionId → { correct?: boolean, score?: number (0..100) }.
 * Returns a CEFR level and per-skill scores (0..100).
 */
export interface PlacementEvaluationInput {
  questionId: string;
  correct: boolean;
  score?: number; // 0..100 for open-ended (conversation/pronunciation)
}

export interface PlacementResult {
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  skillScores: Record<string, number>;
  accuracy: number;
  answered: number;
  total: number;
  strengthsFa: string[];
  focusFa: string[];
  recommendedCourse: string;
  summaryFa: string;
}

const SKILL_BY_STAGE: Record<PlacementStage, string> = {
  vocab: 'vocab', grammar: 'grammar', reading: 'reading', listening: 'listening',
  conversation: 'speaking', pronunciation: 'pronunciation', writing: 'grammar',
};

export function evaluatePlacement(inputs: PlacementEvaluationInput[]): PlacementResult {
  const byId = new Map(inputs.map((i) => [i.questionId, i]));
  const stagePoints = new Map<string, { earned: number; max: number }>();

  // Weight questions by difficulty (higher CEFR questions count more)
  const difficultyWeight: Record<string, number> = { A1: 1, A2: 1.25, B1: 1.6, B2: 2.1, C1: 2.7, C2: 3.4 };
  let totalEarned = 0;
  let totalMax = 0;
  let answered = 0;

  for (const q of PLACEMENT_QUESTIONS) {
    const stageSkill = SKILL_BY_STAGE[q.stage];
    const cur = stagePoints.get(stageSkill) ?? { earned: 0, max: 0 };
    const w = difficultyWeight[q.cefr] || 1;
    totalMax += w;
    const a = byId.get(q.id);
    let earned = 0;
    if (a) {
      answered += 1;
      if (q.kind === 'speak' && q.stage === 'conversation') {
        earned = w * ((a.score ?? (a.correct ? 80 : 0)) / 100);
      } else if (q.kind === 'speak' && q.stage === 'pronunciation') {
        earned = w * ((a.score ?? (a.correct ? 80 : 0)) / 100);
      } else {
        earned = a.correct ? w : 0;
      }
    }
    cur.earned += earned;
    cur.max += w;
    stagePoints.set(stageSkill, cur);
    totalEarned += earned;
  }

  const accuracy = totalMax ? totalEarned / totalMax : 0;

  // Skill scores: 0..100, calibrated to the difficulty weights
  const skillScores: Record<string, number> = {};
  for (const skill of ['vocab', 'grammar', 'reading', 'listening', 'speaking', 'pronunciation']) {
    const p = stagePoints.get(skill);
    const raw = p && p.max ? p.earned / p.max : 0;
    skillScores[skill] = Math.round(Math.min(100, raw * 100));
  }

  // CEFR level from weighted accuracy
  let level: PlacementResult['level'] = 'A1';
  if (accuracy >= 0.82) level = 'C1';
  else if (accuracy >= 0.68) level = 'B2';
  else if (accuracy >= 0.5) level = 'B1';
  else if (accuracy >= 0.33) level = 'A2';
  else level = 'A1';
  // If they nailed the C2 question and most C1s, allow C2
  const c2 = byId.get('pv6')?.correct;
  const c1s = ['pv5', 'pg6'].filter((id) => byId.get(id)?.correct).length;
  if (level === 'C1' && c2 && c1s === 2 && accuracy >= 0.85) level = 'C2';

  const labels: Record<string, string> = {
    vocab: 'واژگان', grammar: 'گرامر', reading: 'درک مطلب', listening: 'شنیداری', speaking: 'مکالمه', pronunciation: 'تلفظ',
  };
  const sorted = Object.entries(skillScores).sort((a, b) => b[1] - a[1]);
  const strengthsFa = sorted.filter(([, s]) => s >= 60).slice(0, 2).map(([k, s]) => `${labels[k]} (${s}٪)`);
  const focusFa = sorted.filter(([, s]) => s < 55).slice(-2).map(([k, s]) => `${labels[k]} (${s}٪)`);

  const levelFa: Record<string, string> = { A1: 'مبتدی', A2: 'پایه', B1: 'میانی', B2: 'میانی بالا', C1: 'پیشرفته', C2: 'تسلط کامل' };
  const summaryFa = `سطح تخمینی تو ${level} (${levelFa[level]}) است. ${strengthsFa.length ? `نقاط قوت: ${strengthsFa.join('، ')}.` : ''} ${focusFa.length ? `پیشنهاد تمرکز: ${focusFa.join('، ')}.` : ''}`;

  return {
    level,
    skillScores,
    accuracy: Math.round(accuracy * 100),
    answered,
    total: PLACEMENT_QUESTIONS.length,
    strengthsFa,
    focusFa,
    recommendedCourse: level.toLowerCase(),
    summaryFa,
  };
}

/** Heuristic scoring of an open-ended conversation response. */
export function scoreOpenAnswer(text: string, minWords: number, keywords: string[]): { correct: boolean; score: number; feedbackFa: string } {
  const clean = text.trim();
  const words = clean.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  const lower = clean.toLowerCase();
  const hasEnglish = words.length >= Math.max(2, Math.floor(minWords * 0.5));
  const matched = keywords.filter((k) => lower.includes(k.toLowerCase())).length;
  let score = 0;
  if (hasEnglish) score += 35;
  if (words.length >= minWords) score += 30;
  if (matched >= 1) score += 20;
  if (/^[A-Z]/.test(clean)) score += 5;
  if (/[.!?]$/.test(clean)) score += 10;
  const correct = score >= 55;
  let feedbackFa = 'پاسخ کوتاه یا نامرتبط بود؛ سعی کن جمله‌های کامل انگلیسی بنویسی.';
  if (score >= 85) feedbackFa = 'عالی! جمله‌های کامل و طبیعی نوشتی.';
  else if (score >= 55) feedbackFa = 'خوب بود؛ با جمله‌های بلندتر و جزئیات بیشتر حتی بهتر می‌شود.';
  return { correct, score, feedbackFa };
}
