/**
 * Pronunciation Lab engine
 * ────────────────────────
 * Two layers:
 *  1. A browser-side speech recognition helper (Web Speech API) scores the
 *     learner's attempt against the target word/sentence (text similarity +
 *     phoneme heuristics). See `scorePronunciation`.
 *  2. Persian-specific coaching: the sounds that Persian speakers most often
 *     confuse (th /θ,ð/, w vs. v, ü vs. u, p/b, silent letters, word stress).
 *
 * We normalise both the target and the transcript to a simplified phoneme-ish
 * key so "th"→"s/t", "w"→"v" confusions are detected explicitly.
 */

export function normalizeEnglish(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Simplified consonant skeleton for tolerant comparison. */
export function phonemeKey(text: string): string {
  return normalizeEnglish(text)
    .replace(/ph/g, 'f')
    .replace(/th/g, 't') // th approximated (detected separately)
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/[aeiou]+/g, 'a')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
      diag = tmp;
    }
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  if (!a && !b) return 1;
  const max = Math.max(a.length, b.length);
  if (!max) return 1;
  return Math.max(0, 1 - levenshtein(a, b) / max);
}

export interface PronScore {
  score: number; // 0..100
  exactMatch: boolean;
  issuesFa: string[];
  matchedWords: number;
  totalWords: number;
  feedbackFa: string;
}

/**
 * Score a spoken attempt (transcript) against a target word or sentence.
 * Combines exact-word match ratio, phoneme-key similarity and specific
 * Persian-speaker confusions.
 */
export function scorePronunciation(target: string, transcript: string): PronScore {
  const tNorm = normalizeEnglish(target);
  const sNorm = normalizeEnglish(transcript);
  const issuesFa: string[] = [];

  if (!tNorm || !sNorm) {
    return {
      score: 0,
      exactMatch: false,
      issuesFa: ['صدایی شناسایی نشد. دوباره واضح‌تر و نزدیک میکروفون بگو.'],
      matchedWords: 0,
      totalWords: tNorm ? tNorm.split(' ').length : 0,
      feedbackFa: 'شنیدم چیزی نگفتی. دوباره تلاش کن!',
    };
  }

  const tWords = tNorm.split(' ');
  const sWords = sNorm.split(' ');
  let matchedWords = 0;
  for (const tw of tWords) {
    if (sWords.some((sw) => sw === tw || similarity(sw, tw) >= 0.75)) matchedWords += 1;
  }
  const wordRatio = matchedWords / tWords.length;
  const phonSim = similarity(phonemeKey(tNorm), phonemeKey(sNorm));
  const charSim = similarity(tNorm.replace(/\s/g, ''), sNorm.replace(/\s/g, ''));

  // Persian-speaker specific confusion checks
  const checks: Array<[RegExp, RegExp, string]> = [
    [/\bth/, /\b[st]/, 'صدای /θ/ در «th» (مثل think) را با «س» یا «ت» نگو؛ زبان را کمی بین دندان‌ها قرار بده.'],
    [/w/, /v/, 'صدای /w/ را با «و» فارسی اشتباه نگیر؛ لب‌ها باید گرد شوند (مثل water).'],
    [/th/, /[sz]/, 'صدای /ð/ در «this/that» شبیه «ذ» فارسی است، اما نوک زبان بین دندان‌ها می‌آید.'],
  ];
  for (const [reT, reS, msg] of checks) {
    if (reT.test(tNorm) && !reT.test(sNorm) && reS.test(sNorm)) issuesFa.push(msg);
  }

  // extra letters = pause/filler
  if (sWords.length > tWords.length + 2) issuesFa.push('جمله را با تأنی و بدون مکث‌های اضافه بگو.');

  // stress & rhythm hints
  if (tWords.length >= 4 && charSim < 0.7) issuesFa.push('سرعت را کمی کم کن و کلمات را به هم پیوسته (connected speech) بگو.');

  let score = Math.round(wordRatio * 55 + phonSim * 25 + charSim * 20);
  if (tWords.length === 1) score = Math.round(wordRatio * 60 + phonSim * 25 + charSim * 15);
  score = Math.max(0, Math.min(100, score));
  const exactMatch = tNorm === sNorm;

  let feedbackFa: string;
  if (score >= 90) feedbackFa = 'فوق‌العاده! تلفظت بسیار نزدیک به گویندهٔ بومی است. 🌟';
  else if (score >= 75) feedbackFa = 'خیلی خوب! فقط کمی روی وضوح صداها کار کن.';
  else if (score >= 55) feedbackFa = 'قابل قبول؛ دوباره گوش بده و هم‌زمان تکرار کن.';
  else feedbackFa = 'نیاز به تمرین بیشتر دارد. ابتدا آرام گوش بده، بعد کلمه‌به‌کلمه تکرار کن.';

  return {
    score,
    exactMatch,
    issuesFa: issuesFa.slice(0, 3),
    matchedWords,
    totalWords: tWords.length,
    feedbackFa,
  };
}

/** Persian-specific pronunciation guide per target sound. */
export const PERSIAN_SOUND_TIPS: Record<string, string> = {
  th: 'صدای /θ/ و /ð/ در فارسی نیست. نوک زبان را بین دندان‌ها بگذار و نفس را عبور بده: think, this.',
  w: 'صدای /w/ با گرد کردن لب‌ها ساخته می‌شود، نه با دندان روی لب پایین (مثل v فارسی): water, work.',
  'short-i': 'مصوت کوتاه /ɪ/ کوتاه‌تر و بازتر از «ای» فارسی است: sit (نه seat).',
  'long-ee': 'مصوت /iː/ بلندتر و کشیده‌تر است: seat (نه sit).',
  p: 'صدای /p/ با رها کردن ناگهانی هوا ساخته می‌شود؛ در فارسی «پ» معمولاً بدون دمش است: pen, park.',
  v: 'صدای /v/ با تماس دندان بالا و لب پایین ساخته می‌شود: very, love.',
  stress: 'در انگلیسی، هجای تکیه‌دار بلندتر، بلندتر و واضح‌تر گفته می‌شود: PHOtograph → phoTOgrapher.',
  'ed-ending': 'پایانهٔ -ed سه تلفظ دارد: /t/ بعد از صامت بی‌صدا (worked)، /d/ بعد از مصوت یا صامت واکدار (played)، /ɪd/ بعد از t/d (wanted).',
  's-ending': 'پایانهٔ -s سوم‌شخص سه تلفظ دارد: /s/ بعد از صامت بی‌صدا (works)، /z/ بعد از واکدار (plays)، /ɪz/ بعد از s/z/sh/ch (watches).',
  'silent-kn': 'حرف k در ابتدای kn تلفظ نمی‌شود: know, knife, knock.',
  'r-colored': 'در انگلیسیِ آمریکایی، r پایان کلمه کمی کشیده تلفظ می‌شود: car, water.',
};

/** Generate a speaking drill from a text (used by the practice generator). */
export function speakingDrillFrom(text: string): { target: string; chunks: string[]; tipFa: string } {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3).join(' '));
  const tipFa = /th/i.test(text)
    ? PERSIAN_SOUND_TIPS.th
    : /\bw/i.test(text)
      ? PERSIAN_SOUND_TIPS.w
      : 'هر جمله را اول آرام گوش بده، بعد هم‌زمان با گوینده تکرار کن (Shadowing).';
  return { target: text, chunks, tipFa };
}
