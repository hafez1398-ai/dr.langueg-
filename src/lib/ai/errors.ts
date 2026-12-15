/**
 * Persian-speaker error analysis engine
 * ──────────────────────────────────────
 * Rule-based detector of the most frequent errors Persian speakers make in
 * English. Each pattern carries a Persian explanation and a correction. Results
 * feed the adaptive engine (error_patterns table) and the conversation coach.
 */

export interface DetectedError {
  code: string;
  titleFa: string;
  explanationFa: string;
  wrong: string;
  correct: string;
  severity: 'low' | 'medium' | 'high';
}

interface Rule {
  code: string;
  titleFa: string;
  explanationFa: string;
  severity: DetectedError['severity'];
  pattern: RegExp;
  correct: (m: RegExpMatchArray) => string;
}

const RULES: Rule[] = [
  {
    code: 'missing-article',
    titleFa: 'حذف حرف تعریف a/an/the',
    explanationFa:
      'در فارسی حرف تعریف وجود ندارد، اما در انگلیسی پیش از اسم‌های مفرد قابل شمارش باید a یا an بیاید و برای اسم‌های مشخص the به کار می‌رود. مثال: «I have book» نادرست است؛ درست: «I have a book».',
    severity: 'high',
    pattern: /\b(I|you|we|they|he|she)\s+(have|has|want|need|like|buy|bought|have got)\s+(car|book|dog|cat|pen|house|job|idea|question|problem|friend|phone|computer|job|apple|umbrella|hour)\b/gi,
    correct: (m) => {
      const w = m[4];
      const art = /^[aeiou]/i.test(w) || /^hour/i.test(w) ? 'an' : 'a';
      return `${m[1]} ${m[2]} ${art} ${w}`;
    },
  },
  {
    code: 'third-person-s',
    titleFa: 'فراموشی s سوم‌شخص مفرد',
    explanationFa:
      'در زمان حال ساده، اگر فاعل he/she/it باشد فعل باید -s یا -es بگیرد. مثال: «He go to school» نادرست است؛ درست: «He goes to school».',
    severity: 'high',
    pattern: /\b(he|she|it)\s+(go|want|like|need|have|do|make|take|come|know|think|work|speak|play|live|eat|watch|study|say)\b/gi,
    correct: (m) => {
      const v = m[2].toLowerCase();
      const map: Record<string, string> = {
        go: 'goes', have: 'has', do: 'does', watch: 'watches', study: 'studies',
      };
      const fixed = map[v] || (/(ch|sh|s|x|z|o)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v + 's');
      return `${m[1]} ${fixed}`;
    },
  },
  {
    code: 'present-continuous-state',
    titleFa: 'استفاده از ing برای افعال حالتی',
    explanationFa:
      'افعالی مثل know، like، want، understand و believe حالت‌اند و معمولاً با ing نمی‌آیند. «I am knowing» نادرست است؛ درست: «I know».',
    severity: 'medium',
    pattern: /\b(am|is|are)\s+(knowing|liking|wanting|understanding|believing|needing|hating|loving|remembering|meaning)\b/gi,
    correct: (m) => {
      const map: Record<string, string> = {
        knowing: 'know', liking: 'like', wanting: 'want', understanding: 'understand',
        believing: 'believe', needing: 'need', hating: 'hate', loving: 'love',
        remembering: 'remember', meaning: 'mean',
      };
      return `${m[1]} ${map[m[2].toLowerCase()] || m[2]}`;
    },
  },
  {
    code: 'past-negative-didnt',
    titleFa: 'استفادهٔ اشتباه از did با فعل گذشته',
    explanationFa:
      'بعد از did not (didn’t) فعل باید ساده باشد، نه گذشته. «I didn’t went» نادرست است؛ درست: «I didn’t go».',
    severity: 'high',
    pattern: /\b(didn['’]?t|did not|didn't|doesn['’]?t|does not|don['’]?t|doesn't)\s+(went|saw|ate|took|made|came|had|got|said|told|bought|thought|knew|wrote|gave|found|left|felt|became|brought|began|kept|held|ran|paid|met|chose|spoke|put|read|caught|taught|understood|won|lost|paid)\b/gi,
    correct: (m) => {
      const irregular: Record<string, string> = {
        went: 'go', saw: 'see', ate: 'eat', took: 'take', made: 'make', came: 'come', had: 'have',
        got: 'get', said: 'say', told: 'tell', bought: 'buy', thought: 'think', knew: 'know',
        wrote: 'write', gave: 'give', found: 'find', left: 'leave', felt: 'feel', became: 'become',
        brought: 'bring', began: 'begin', kept: 'keep', held: 'hold', ran: 'run', paid: 'pay',
        met: 'meet', chose: 'choose', spoke: 'speak', put: 'put', read: 'read', caught: 'catch',
        taught: 'teach', understood: 'understand', won: 'win', lost: 'lose',
      };
      return `${m[1]} ${irregular[m[2].toLowerCase()] || m[2]}`;
    },
  },
  {
    code: 'be-verb-present',
    titleFa: 'جاافتادن فعل to be',
    explanationFa:
      'در انگلیسی جمله باید فعل داشته باشد. در فارسی می‌گوییم «من خسته‌ام» بدون فعل، اما در انگلیسی «I am tired». «I tired» نادرست است.',
    severity: 'high',
    pattern: /\b(I)\s+(tired|hungry|happy|sad|ready|busy|late|sick|thirsty|angry|nervous|excited|bored|afraid|home|here|there)\b(?!\s+(am|was|is|are))/gi,
    correct: (m) => `I am ${m[2]}`,
  },
  {
    code: 'plural-after-number',
    titleFa: 'جمع بستن اسم پس از عدد',
    explanationFa:
      'در انگلیسی پس از عدد جمع (مثل two, three) اسم جمع بسته نمی‌شود؛ چون خود عدد جمع را نشان می‌دهد. «two books» درست است و «two book» نادرست؛ اما «two books» درست، و در فارسی «دو کتاب» هم مفرد است. خطای رایج: «three childs» → «three children».',
    severity: 'medium',
    pattern: /\b(two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|hundred|thousand)\s+(child|person|man|woman|foot|tooth|mouse|sheep|fish)\b(?!\s+s)/gi,
    correct: (m) => {
      const plural: Record<string, string> = {
        child: 'children', person: 'people', man: 'men', woman: 'women',
        foot: 'feet', tooth: 'teeth', mouse: 'mice', sheep: 'sheep', fish: 'fish',
      };
      return `${m[1]} ${plural[m[2].toLowerCase()] || m[2]}`;
    },
  },
  {
    code: 'wrong-preposition-in',
    titleFa: 'حروف اضافهٔ اشتباه (in/on/at)',
    explanationFa:
      'برای زمان و مکان، in برای بازه‌های بزرگ (in the morning, in Tehran)، on برای روزها و سطوح (on Monday, on the table) و at برای نقطه‌های دقیق (at 5, at home) به کار می‌رود. «in Monday» نادرست است؛ درست: «on Monday».',
    severity: 'medium',
    pattern: /\bin\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|weekend|night)\b/gi,
    correct: (m) => (/night/i.test(m[1]) ? `at ${m[1]}` : `on ${m[1]}`),
  },
  {
    code: 'since-vs-for',
    titleFa: 'اشتباه since و for',
    explanationFa:
      'برای مدت‌زمان از for استفاده می‌کنیم (for two years) و برای نقطهٔ شروع از since (since 2020). «I live here since 3 years» نادرست است؛ درست: «I have lived here for three years».',
    severity: 'medium',
    pattern: /\b(for|since)\s+(\d+|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|a few|many|several)\s+(years?|months?|weeks?|days?|hours?)\b/gi,
    correct: (m) => {
      if (/^since$/i.test(m[1])) return `for ${m[2]} ${m[3]}`;
      return `${m[1]} ${m[2]} ${m[3]}`;
    },
  },
  {
    code: 'double-comparative',
    titleFa: 'مقایسه‌ای مضاعف (more better)',
    explanationFa:
      'صفت‌های کوتاه با -er و صفت‌های بلند با more مقایسه می‌شوند؛ هرگز هر دو با هم. «more better» نادرست است؛ درست: «better».',
    severity: 'medium',
    pattern: /\bmore\s+(better|worse|bigger|smaller|easier|harder|faster|slower|cheaper|expensive|taller|shorter|happier|older|younger)\b/gi,
    correct: (m) => m[1].toLowerCase(),
  },
  {
    code: 'adjective-adverb',
    titleFa: 'اشتباه صفت و قید',
    explanationFa:
      'برای توصیف فعل از قید استفاده می‌شود نه صفت. «He speaks English good» نادرست است؛ درست: «He speaks English well».',
    severity: 'medium',
    pattern: /\b(speak|speaks|spoke|run|runs|drive|drives|write|writes|work|works|play|plays|sing|sings)\s+(\w+\s+)?(good|bad|quick|slow|careful|easy|happy|beautiful)\b/gi,
    correct: (m) => {
      const adv: Record<string, string> = {
        good: 'well', bad: 'badly', quick: 'quickly', slow: 'slowly', careful: 'carefully',
        easy: 'easily', happy: 'happily', beautiful: 'beautifully',
      };
      return `${m[1]} ${m[2] || ''}${adv[m[3].toLowerCase()] || m[3]}`;
    },
  },
  {
    code: 'its-it-is',
    titleFa: 'اشتباه its و it’s',
    explanationFa:
      'it’s مخفف it is است و its ملکی («مالِ آن»). «Its a good day» نادرست است؛ درست: «It’s a good day».',
    severity: 'low',
    pattern: /\bits\s+(a|an|the|very|not|too|so|my|your|good|bad)\b/gi,
    correct: (m) => `it's ${m[1]}`,
  },
  {
    code: 'bare-infinitive',
    titleFa: 'حذف to پیش از فعل',
    explanationFa:
      'در انگلیسی پیش از مصدر اغلب to می‌آید: «I want to go». «I want go» نادرست است.',
    severity: 'high',
    pattern: /\b(want|wants|wanted|need|needs|needed|plan|plans|hope|hopes|decide|decides|try|tries|learn|learns|love|loves|like|likes|hate|hates)\s+(go|eat|play|study|work|buy|see|watch|learn|speak|travel|read|write|come|stay|sleep|live|help)\b/gi,
    correct: (m) => `${m[1]} to ${m[2]}`,
  },
  {
    code: 'were-with-singular',
    titleFa: 'استفادهٔ was/were',
    explanationFa:
      'برای he/she/it و I در گذشته از was و برای you/we/they از were استفاده می‌شود. «They was happy» نادرست است؛ درست: «They were happy».',
    severity: 'medium',
    pattern: /\b(they|we|you)\s+was\b/gi,
    correct: (m) => `${m[1]} were`,
  },
  {
    code: 'have-has-got',
    titleFa: 'ساختار have/has در حال کامل',
    explanationFa:
      'در حال کامل (present perfect) بعد از have/has فعل به شکل گذشتهٔ سوم (past participle) می‌آید: «I have seen» نه «I have saw».',
    severity: 'medium',
    pattern: /\b(have|has)\s+(saw|went|ate|took|gave|wrote|spoke|broke|chose|drove|forgot|got|knew|ran|rang|sang|swam|threw|wore|began|drank|did|went)\b/gi,
    correct: (m) => {
      const pp: Record<string, string> = {
        saw: 'seen', went: 'gone', ate: 'eaten', took: 'taken', gave: 'given', wrote: 'written',
        spoke: 'spoken', broke: 'broken', chose: 'chosen', drove: 'driven', forgot: 'forgotten',
        got: 'gotten', knew: 'known', ran: 'run', rang: 'rung', sang: 'sung', swam: 'swum',
        threw: 'thrown', wore: 'worn', began: 'begun', drank: 'drunk', did: 'done',
      };
      return `${m[1]} ${pp[m[2].toLowerCase()] || m[2]}`;
    },
  },
  {
    code: 'much-many',
    titleFa: 'اشتباه much و many',
    explanationFa:
      'many برای اسم‌های قابل شمارش (many books) و much برای غیرقابل شمارش (much water) به کار می‌رود.',
    severity: 'low',
    pattern: /\bmuch\s+(books|people|friends|cars|apples|students|days|things|words|questions|problems|children|jobs)\b/gi,
    correct: (m) => `many ${m[1]}`,
  },
  {
    code: 'a-an-vowel',
    titleFa: 'اشتباه a و an',
    explanationFa:
      'پیش از صدای مصوت an و پیش از صدای صامت a می‌آید: an apple, a book. «a apple» نادرست است.',
    severity: 'low',
    pattern: /\ba\s+([aeiouAEIOU]\w+)\b/gi,
    correct: (m) => `an ${m[1]}`,
  },
  {
    code: 'verb-subject-order',
    titleFa: 'ترتیب فعل و فاعل در سؤال',
    explanationFa:
      'در سؤال‌های انگلیسی فعل کمکی پیش از فاعل می‌آید: «Do you like…?» نه «You like…?».',
    severity: 'medium',
    pattern: /^(You\s+(like|want|need|have|know|work|live|speak)\b[^?]*)\?$/i,
    correct: (m) => {
      const map: Record<string, string> = { like: 'Do you like', want: 'Do you want', need: 'Do you need', have: 'Do you have', know: 'Do you know', work: 'Do you work', live: 'Do you live', speak: 'Do you speak' };
      const rest = m[1].replace(/^You\s+\w+/i, '').trim();
      return `${map[m[2].toLowerCase()] || 'Do you ' + m[2]} ${rest}`.trim() + '?';
    },
  },
];

/** Detect errors in an English utterance. Returns at most `limit` findings. */
export function detectErrors(text: string, limit = 5): DetectedError[] {
  const out: DetectedError[] = [];
  if (!text || text.trim().length < 2) return out;
  const seen = new Set<string>();
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    const m = text.match(rule.pattern);
    if (m) {
      const match = m as unknown as RegExpMatchArray;
      if (seen.has(rule.code)) continue;
      seen.add(rule.code);
      let corrected = '';
      try {
        corrected = rule.correct(match);
      } catch {
        corrected = '';
      }
      out.push({
        code: rule.code,
        titleFa: rule.titleFa,
        explanationFa: rule.explanationFa,
        wrong: match[0],
        correct: corrected || match[0],
        severity: rule.severity,
      });
      rule.pattern.lastIndex = 0;
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Produce an improved version of the text using all applied corrections. */
export function autoCorrect(text: string): { corrected: string; errors: DetectedError[] } {
  const errors = detectErrors(text, 6);
  let corrected = text;
  for (const e of errors) {
    if (e.correct && e.correct !== e.wrong) {
      corrected = corrected.replace(e.wrong, e.correct);
    }
  }
  return { corrected, errors };
}

/** Register detected errors into the user's error profile (best-effort, never throws). */
export function recordErrorPatterns(
  db: import('better-sqlite3').Database,
  userId: number,
  errors: DetectedError[],
): void {
  if (!errors.length) return;
  const upsert = db.prepare(`
    INSERT INTO error_patterns (user_id, code, title_fa, count, last_example, explanation_fa, updated_at)
    VALUES (?, ?, ?, 1, ?, ?, ?)
    ON CONFLICT(user_id, code) DO UPDATE SET
      count = count + 1,
      last_example = excluded.last_example,
      updated_at = excluded.updated_at
  `);
  const now = new Date().toISOString();
  for (const e of errors) {
    try {
      upsert.run(userId, e.code, e.titleFa, e.wrong, e.explanationFa, now);
    } catch {
      /* ignore */
    }
  }
}

/** List all known error codes with Persian explanations (for admin/docs). */
export function listErrorRules(): Array<{ code: string; titleFa: string; explanationFa: string; severity: string }> {
  return RULES.map((r) => ({ code: r.code, titleFa: r.titleFa, explanationFa: r.explanationFa, severity: r.severity }));
}
