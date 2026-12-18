import { z } from 'zod';

/**
 * CMS validation & normalization
 * ──────────────────────────────
 * Shared rules for content authored in the admin panel: section payloads of
 * every lesson kind, grammar topics (+ questions), stories, pronunciation
 * items and vocabulary. Every mutation validates here before it reaches SQL, so
 * malformed content can never break the learner player or grading engine.
 */

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];
export const cefrSchema = z.enum(CEFR_LEVELS);

const shortText = (max = 300) => z.string().trim().max(max);
const faText = (max = 2000) => z.string().trim().max(max);

/** URL-safe slug from an English title (lowercase ascii, dashes). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Random id suffix for text primary keys (stories, pronunciation items). */
export function uniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}${rand}`;
}

// ───────────────────────────── Lesson sections ─────────────────────────────

export const SECTION_KINDS = [
  'info',
  'vocab_card',
  'image_choose',
  'listen_choose',
  'build_sentence',
  'grammar_note',
  'fill_blank',
  'dialogue',
  'speak',
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

const stringArray = (min: number, max: number) => z.array(z.string().trim().min(1).max(120)).min(min).max(max);

const infoSchema = z.object({
  titleFa: faText(120),
  bodyFa: faText(1500),
});

const vocabCardSchema = z.object({
  word: z.string().trim().min(1).max(60),
  ipa: shortText(80).optional().default(''),
  meaningFa: faText(200),
  imageKey: shortText(40).optional().default('sparkles'),
  exampleEn: shortText(300).optional().default(''),
  exampleFa: faText(300).optional().default(''),
});

const optionChoiceSchema = z.object({
  prompt: faText(300),
  options: stringArray(2, 6),
  answerIndex: z.number().int().min(0),
  explanationFa: faText(500).optional().default(''),
});

const imageChooseSchema = z.object({
  prompt: faText(300).optional().default('کدام تصویر با این واژه مطابقت دارد؟'),
  target: z.object({
    word: z.string().trim().min(1).max(60),
    imageKey: shortText(40).optional().default('sparkles'),
    meaningFa: faText(200).optional().default(''),
  }),
  options: z.array(z.object({ word: z.string().trim().min(1).max(60), imageKey: shortText(40).optional().default('sparkles') })).min(2).max(6),
  answerIndex: z.number().int().min(0),
  explanationFa: faText(500).optional().default(''),
});

const listenChooseSchema = z.object({
  prompt: faText(300).optional().default('به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.'),
  audioText: z.string().trim().min(1).max(200),
  options: stringArray(2, 6),
  answerIndex: z.number().int().min(0),
  translationFa: faText(200).optional().default(''),
  explanationFa: faText(500).optional().default(''),
});

const buildSentenceSchema = z.object({
  promptFa: faText(300).optional().default('واژه‌ها را مرتب کن تا جملهٔ درست ساخته شود.'),
  translation: faText(300).optional().default(''),
  tokens: stringArray(2, 20),
  answer: stringArray(2, 20),
  explanationFa: faText(500).optional().default(''),
});

const grammarNoteSchema = z.object({
  slug: shortText(80).optional().default(''),
  titleFa: faText(120),
  titleEn: shortText(120).optional().default(''),
  summaryFa: faText(800).optional().default(''),
  rules: z.array(z.string().trim().max(300)).max(8).optional().default([]),
  examples: z.array(z.object({ en: shortText(300), fa: faText(300) })).max(8).optional().default([]),
  commonErrors: z.array(z.object({ wrong: shortText(200), right: shortText(200), whyFa: faText(300) })).max(6).optional().default([]),
});

const fillBlankSchema = z.object({
  sentence: z.string().trim().min(1).max(400),
  promptFa: faText(300).optional().default('جای خالی را با گزینهٔ درست کامل کن.'),
  options: stringArray(2, 6),
  answerIndex: z.number().int().min(0),
  explanationFa: faText(500).optional().default(''),
});

const dialogueSchema = z.object({
  titleFa: faText(120).optional().default('گفتگوی نمونه'),
  lines: z
    .array(
      z.object({
        speaker: shortText(40).optional().default('A'),
        en: z.string().trim().min(1).max(300),
        fa: faText(300).optional().default(''),
      }),
    )
    .min(1)
    .max(30),
  tipFa: faText(300).optional().default(''),
});

const speakSchema = z.object({
  text: z.string().trim().min(1).max(300),
  translationFa: faText(300).optional().default(''),
  tipFa: faText(300).optional().default(''),
});

const sectionSchemas: Record<SectionKind, z.ZodTypeAny> = {
  info: infoSchema,
  vocab_card: vocabCardSchema,
  image_choose: imageChooseSchema,
  listen_choose: listenChooseSchema,
  build_sentence: buildSentenceSchema,
  grammar_note: grammarNoteSchema,
  fill_blank: fillBlankSchema,
  dialogue: dialogueSchema,
  speak: speakSchema,
};

export const GRADED_SECTION_KINDS: SectionKind[] = ['image_choose', 'listen_choose', 'build_sentence', 'fill_blank', 'speak'];

export interface SectionInput {
  id?: number;
  kind: string;
  payload: unknown;
}

export type SectionValidation =
  | { ok: true; sections: Array<{ id?: number; kind: SectionKind; sortOrder: number; payload: Record<string, unknown> }> }
  | { ok: false; error: string };

/**
 * Validate a full ordered list of lesson sections. Each payload is normalized
 * against its kind schema; answer indexes are bounds-checked (and for
 * build_sentence the answer tokens must be a permutation of tokensesque tokens).
 */
export function validateSections(input: unknown): SectionValidation {
  if (!Array.isArray(input)) return { ok: false, error: 'فهرست بخش‌ها نامعتبر است.' };
  if (input.length === 0) return { ok: false, error: 'درس باید حداقل یک بخش داشته باشد.' };
  if (input.length > 60) return { ok: false, error: 'تعداد بخش‌های درس بیش از حد مجاز است.' };

  const out: Array<{ id?: number; kind: SectionKind; sortOrder: number; payload: Record<string, unknown> }> = [];
  for (let i = 0; i < input.length; i++) {
    const raw = input[i] as SectionInput | null;
    if (!raw || typeof raw !== 'object') return { ok: false, error: `بخش ${i + 1} نامعتبر است.` };
    const kind = String(raw.kind || '');
    if (!(SECTION_KINDS as readonly string[]).includes(kind)) {
      return { ok: false, error: `نوع بخش «${kind}» در بخش ${i + 1} پشتیبانی نمی‌شود.` };
    }
    const schema = sectionSchemas[kind as SectionKind];
    const parsed = schema.safeParse(raw.payload ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { ok: false, error: `بخش ${i + 1} (${kind}): ${issue?.path?.join('.') || 'مقدار'} — ${issue?.message || 'نامعتبر'}` };
    }
    const payload = parsed.data as Record<string, unknown>;

    // Bounds checks that depend on other fields
    if ('answerIndex' in payload) {
      const idx = Number(payload.answerIndex);
      const optLen = Array.isArray(payload.options) ? payload.options.length : 0;
      if (!Number.isInteger(idx) || idx < 0 || idx >= optLen) {
        return { ok: false, error: `بخش ${i + 1}: پاسخ درست خارج از گزینه‌هاست.` };
      }
    }
    if (kind === 'build_sentence') {
      const tokens = payload.tokens as string[];
      const answer = payload.answer as string[];
      const norm = (arr: string[]) => arr.map((t) => t.toLowerCase()).sort().join(' ');
      if (norm(tokens) !== norm(answer)) {
        return { ok: false, error: `بخش ${i + 1}: واژه‌های جمله باید همان واژه‌های پاسخ درست باشند.` };
      }
    }
    out.push({
      id: typeof raw.id === 'number' && Number.isInteger(raw.id) ? raw.id : undefined,
      kind: kind as SectionKind,
      sortOrder: i,
      payload,
    });
  }
  return { ok: true, sections: out };
}

// ───────────────────────────── Vocabulary ─────────────────────────────

export const vocabularySchema = z.object({
  word: z.string().trim().min(1).max(60),
  ipa: shortText(80).optional().default(''),
  meaningFa: faText(200),
  definitionEn: shortText(400).optional().default(''),
  partOfSpeech: shortText(30).optional().default('noun'),
  exampleEn: shortText(300).optional().default(''),
  exampleFa: faText(300).optional().default(''),
  level: cefrSchema.optional().default('A1'),
  category: shortText(40).optional().default('general'),
  imageKey: shortText(40).optional().default('sparkles'),
  synonyms: z.array(shortText(40)).optional().default([]),
  antonyms: z.array(shortText(40)).optional().default([]),
  family: z.array(shortText(40)).optional().default([]),
});

// ───────────────────────────── Grammar topics ─────────────────────────────

const grammarQuestionSchema = z.object({
  prompt: z.string().trim().min(1).max(400),
  promptFa: faText(300).optional().default('گزینهٔ درست را انتخاب کن'),
  options: stringArray(2, 6),
  answerIndex: z.number().int().min(0),
  explanationFa: faText(500).optional().default(''),
});

export const grammarTopicSchema = z.object({
  slug: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v ? v : '')),
  titleEn: z.string().trim().min(1).max(120),
  titleFa: faText(120).min(1),
  cefr: cefrSchema.optional().default('A1'),
  category: shortText(40).optional().default('tenses'),
  summaryFa: faText(800).optional().default(''),
  explanationFa: faText(4000).optional().default(''),
  rules: z.array(z.string().trim().max(400)).max(12).optional().default([]),
  examples: z.array(z.object({ en: shortText(300), fa: faText(300) })).max(12).optional().default([]),
  commonErrors: z.array(z.object({ wrong: shortText(200), right: shortText(200), whyFa: faText(300) })).max(8).optional().default([]),
  questions: z.array(grammarQuestionSchema).max(20).optional().default([]),
});

export const grammarQuestionBoundsOk = (q: { options: string[]; answerIndex: number }) =>
  q.answerIndex >= 0 && q.answerIndex < q.options.length;

// ───────────────────────────── Stories ─────────────────────────────

export const storySchema = z.object({
  titleEn: z.string().trim().min(1).max(120),
  titleFa: faText(120).min(1),
  level: cefrSchema.optional().default('A1'),
  summaryFa: faText(800).optional().default(''),
  coverKey: shortText(40).optional().default('book'),
  paragraphs: z.array(z.object({ en: z.string().trim().min(1).max(1500), fa: faText(1500).optional().default('') })).min(1).max(40),
  vocab: z
    .array(z.object({ word: z.string().trim().min(1).max(60), meaningFa: faText(200).optional().default('') }))
    .max(30)
    .optional()
    .default([]),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(1).max(400),
        options: stringArray(2, 6),
        answerIndex: z.number().int().min(0),
        explanationFa: faText(500).optional().default(''),
      }),
    )
    .max(15)
    .optional()
    .default([]),
  xp: z.number().int().min(0).max(200).optional().default(30),
  estimatedMinutes: z.number().int().min(1).max(120).optional().default(6),
  isPublished: z.boolean().optional().default(true),
});

// ───────────────────────────── Pronunciation ─────────────────────────────

export const pronunciationSchema = z.object({
  sound: z.string().trim().min(1).max(80),
  category: shortText(30).optional().default('consonant'),
  word: z.string().trim().min(1).max(60),
  ipa: shortText(80).optional().default(''),
  sentenceEn: z.string().trim().max(300).optional().default(''),
  sentenceFa: faText(300).optional().default(''),
  tipFa: faText(600).optional().default(''),
  level: cefrSchema.optional().default('A1'),
  contrastWord: shortText(60).optional().default(''),
  contrastIpa: shortText(80).optional().default(''),
});

/** Format the first zod issue into a short Persian error string. */
export function zodErrorFa(err: z.ZodError, fallback = 'داده‌های ورودی نامعتبر است.'): string {
  const issue = err.issues[0];
  if (!issue) return fallback;
  return `${issue.path.join('.') || 'فرم'}: ${issue.message}`;
}

// ───────────────────────────── Section editor metadata ─────────────────────────────

export interface SectionKindInfo {
  kind: SectionKind;
  labelFa: string;
  descriptionFa: string;
  graded: boolean;
  /** Human-readable field list used by the generic form renderer in the admin UI. */
  fields: Array<{ key: string; labelFa: string; type: 'text' | 'textarea' | 'number' | 'select' | 'switch' | 'list' | 'json'; options?: string[]; placeholder?: string; required?: boolean }>;
}

/** Metadata driving the admin section editor (labels, field shapes, graded flag). */
export function sectionKindsInfo(): SectionKindInfo[] {
  return [
    {
      kind: 'info', labelFa: 'متن معرفی / پایان', descriptionFa: 'بخش بدون نمره برای توضیح شروع یا پایان درس.', graded: false,
      fields: [
        { key: 'titleFa', labelFa: 'عنوان', type: 'text', required: true },
        { key: 'bodyFa', labelFa: 'متن', type: 'textarea', required: true },
      ],
    },
    {
      kind: 'vocab_card', labelFa: 'کارت واژه', descriptionFa: 'نمایش واژه با تصویر و تلفظ (بدون نمره).', graded: false,
      fields: [
        { key: 'word', labelFa: 'واژهٔ انگلیسی', type: 'text', required: true },
        { key: 'ipa', labelFa: 'آوانگاری (IPA)', type: 'text' },
        { key: 'meaningFa', labelFa: 'معنی فارسی', type: 'text', required: true },
        { key: 'imageKey', labelFa: 'کلید تصویر', type: 'text', placeholder: 'sparkles' },
        { key: 'exampleEn', labelFa: 'مثال انگلیسی', type: 'text' },
        { key: 'exampleFa', labelFa: 'ترجمهٔ مثال', type: 'text' },
      ],
    },
    {
      kind: 'image_choose', labelFa: 'انتخاب تصویر', descriptionFa: 'کاربر تصویر مطابق واژه را انتخاب می‌کند (نمره‌دار).', graded: true,
      fields: [
        { key: 'prompt', labelFa: 'صورت سؤال', type: 'text' },
        { key: 'target.word', labelFa: 'واژهٔ هدف', type: 'text', required: true },
        { key: 'target.imageKey', labelFa: 'تصویر هدف', type: 'text' },
        { key: 'target.meaningFa', labelFa: 'معنی هدف', type: 'text' },
        { key: 'options', labelFa: 'گزینه‌ها', type: 'json', placeholder: '[{"word":"cat","imageKey":"cat"}, …]' },
        { key: 'answerIndex', labelFa: 'شمارهٔ گزینهٔ درست (از ۰)', type: 'number', required: true },
        { key: 'explanationFa', labelFa: 'توضیح پاسخ', type: 'textarea' },
      ],
    },
    {
      kind: 'listen_choose', labelFa: 'انتخاب از شنیده', descriptionFa: 'پخش صدا و انتخاب واژهٔ شنیده‌شده (نمره‌دار).', graded: true,
      fields: [
        { key: 'prompt', labelFa: 'صورت سؤال', type: 'text' },
        { key: 'audioText', labelFa: 'متن پخش صوتی', type: 'text', required: true },
        { key: 'options', labelFa: 'گزینه‌ها (JSON یا هر خط یک مورد)', type: 'list' },
        { key: 'answerIndex', labelFa: 'شمارهٔ گزینهٔ درست (از ۰)', type: 'number', required: true },
        { key: 'translationFa', labelFa: 'ترجمه', type: 'text' },
        { key: 'explanationFa', labelFa: 'توضیح پاسخ', type: 'textarea' },
      ],
    },
    {
      kind: 'build_sentence', labelFa: 'جمله‌سازی', descriptionFa: 'چیدن واژه‌ها برای ساخت جمله (نمره‌دار).', graded: true,
      fields: [
        { key: 'promptFa', labelFa: 'راهنما', type: 'text' },
        { key: 'translation', labelFa: 'ترجمهٔ جمله', type: 'text' },
        { key: 'tokens', labelFa: 'واژه‌های درهم‌ریخته', type: 'list' },
        { key: 'answer', labelFa: 'واژه‌های جملهٔ درست', type: 'list', required: true },
        { key: 'explanationFa', labelFa: 'توضیح پاسخ', type: 'textarea' },
      ],
    },
    {
      kind: 'grammar_note', labelFa: 'نکتهٔ گرامری', descriptionFa: 'توضیح گرامر با قاعده و مثال (بدون نمره).', graded: false,
      fields: [
        { key: 'titleFa', labelFa: 'عنوان', type: 'text', required: true },
        { key: 'titleEn', labelFa: 'عنوان انگلیسی', type: 'text' },
        { key: 'summaryFa', labelFa: 'خلاصه', type: 'textarea' },
        { key: 'rules', labelFa: 'قاعده‌ها', type: 'list' },
        { key: 'examples', labelFa: 'مثال‌ها', type: 'json' },
        { key: 'commonErrors', labelFa: 'اشتباه‌های رایج', type: 'json' },
      ],
    },
    {
      kind: 'fill_blank', labelFa: 'جای خالی', descriptionFa: 'کامل‌کردن جمله با گزینهٔ درست (نمره‌دار).', graded: true,
      fields: [
        { key: 'sentence', labelFa: 'جمله (با ___ برای جای خالی)', type: 'text', required: true },
        { key: 'promptFa', labelFa: 'راهنما', type: 'text' },
        { key: 'options', labelFa: 'گزینه‌ها', type: 'list' },
        { key: 'answerIndex', labelFa: 'شمارهٔ گزینهٔ درست (از ۰)', type: 'number', required: true },
        { key: 'explanationFa', labelFa: 'توضیح پاسخ', type: 'textarea' },
      ],
    },
    {
      kind: 'dialogue', labelFa: 'گفتگو', descriptionFa: 'گفتگوی نمونه برای خواندن و گوش‌دادن (بدون نمره).', graded: false,
      fields: [
        { key: 'titleFa', labelFa: 'عنوان', type: 'text' },
        { key: 'lines', labelFa: 'خطوط گفتگو', type: 'json' },
        { key: 'tipFa', labelFa: 'نکته', type: 'textarea' },
      ],
    },
    {
      kind: 'speak', labelFa: 'تمرین گفتار', descriptionFa: 'کاربر جمله را بلند می‌گوید؛ سرور رونویس را می‌سنجد (نمره‌دار).', graded: true,
      fields: [
        { key: 'text', labelFa: 'جملهٔ هدف', type: 'text', required: true },
        { key: 'translationFa', labelFa: 'ترجمه', type: 'text' },
        { key: 'tipFa', labelFa: 'نکتهٔ تلفظ', type: 'textarea' },
      ],
    },
  ];
}
