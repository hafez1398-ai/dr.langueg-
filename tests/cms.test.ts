import { describe, it, expect } from 'vitest';
import {
  validateSections, vocabularySchema, grammarTopicSchema, storySchema, pronunciationSchema,
  slugify, uniqueId, SECTION_KINDS, sectionKindsInfo, zodErrorFa,
} from '@/lib/cms';

describe('CMS section validation', () => {
  it('accepts a full lesson with every kind and normalizes sort order', () => {
    const res = validateSections([
      { kind: 'info', payload: { titleFa: 'سلام', bodyFa: 'متن' } },
      { kind: 'vocab_card', payload: { word: 'cat', meaningFa: 'گربه' } },
      { kind: 'image_choose', payload: { target: { word: 'cat', imageKey: 'cat' }, options: [{ word: 'cat', imageKey: 'cat' }, { word: 'dog', imageKey: 'dog' }], answerIndex: 0 } },
      { kind: 'listen_choose', payload: { audioText: 'cat', options: ['cat', 'dog'], answerIndex: 1 } },
      { kind: 'build_sentence', payload: { tokens: ['is', 'cat', 'This', 'a'], answer: ['This', 'is', 'a', 'cat'] } },
      { kind: 'grammar_note', payload: { titleFa: 'فعل بودن', rules: ['I am'], examples: [{ en: 'I am Ali', fa: 'من علی هستم' }] } },
      { kind: 'fill_blank', payload: { sentence: 'She ___ a teacher.', options: ['is', 'are'], answerIndex: 0 } },
      { kind: 'dialogue', payload: { lines: [{ speaker: 'A', en: 'Hi', fa: 'سلام' }] } },
      { kind: 'speak', payload: { text: 'This is a cat.' } },
    ]);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sections).toHaveLength(9);
      expect(res.sections.map((s) => s.kind)).toEqual([...SECTION_KINDS]);
      expect(res.sections[8].sortOrder).toBe(8);
    }
  });

  it('rejects out-of-range answer indexes, mismatched build tokens and unknown kinds', () => {
    expect(validateSections([]).ok).toBe(false);
    expect(validateSections('not-an-array').ok).toBe(false);
    expect(validateSections([{ kind: 'nope', payload: {} }]).ok).toBe(false);
    expect(validateSections([{ kind: 'listen_choose', payload: { audioText: 'x', options: ['a', 'b'], answerIndex: 5 } }]).ok).toBe(false);
    expect(validateSections([{ kind: 'fill_blank', payload: { sentence: 'a ___', options: ['a', 'b'], answerIndex: -1 } }]).ok).toBe(false);
    expect(validateSections([{ kind: 'build_sentence', payload: { tokens: ['a', 'b'], answer: ['a', 'c'] } }]).ok).toBe(false);
    expect(validateSections([{ kind: 'image_choose', payload: { target: { word: 'x' }, options: [{ word: 'x' }], answerIndex: 0 } }]).ok).toBe(false);
    const bad = validateSections([{ kind: 'info', payload: { titleFa: '' } }]);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('بخش 1');
  });

  it('keeps stable section ids when present', () => {
    const res = validateSections([{ id: 42, kind: 'speak', payload: { text: 'Hello world.' } }]);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.sections[0].id).toBe(42);
  });

  it('exposes metadata for every kind, with graded flags', () => {
    const info = sectionKindsInfo();
    expect(info.map((k) => k.kind)).toEqual([...SECTION_KINDS]);
    expect(info.filter((k) => k.graded).map((k) => k.kind).sort()).toEqual(['build_sentence', 'fill_blank', 'image_choose', 'listen_choose', 'speak']);
    for (const k of info) expect(k.fields.length).toBeGreaterThan(0);
  });
});

describe('CMS entity schemas', () => {
  it('validates vocabulary with defaults', () => {
    const v = vocabularySchema.parse({ word: 'apple', meaningFa: 'سیب' });
    expect(v.level).toBe('A1');
    expect(v.partOfSpeech).toBe('noun');
    expect(v.synonyms).toEqual([]);
    expect(vocabularySchema.safeParse({ word: '', meaningFa: '' }).success).toBe(false);
    expect(vocabularySchema.safeParse({ word: 'a', meaningFa: 'ب', level: 'Z9' }).success).toBe(false);
  });

  it('validates grammar topics and bounds-checks questions separately', () => {
    const g = grammarTopicSchema.parse({
      titleEn: 'Present Simple', titleFa: 'حال ساده',
      questions: [{ prompt: 'She ___ tea.', options: ['drinks', 'drink'], answerIndex: 0, explanationFa: 'چون سوم‌شخص است.' }],
    });
    expect(g.cefr).toBe('A1');
    expect(g.questions).toHaveLength(1);
    expect(grammarTopicSchema.safeParse({ titleEn: 'x', titleFa: '' }).success).toBe(false);
  });

  it('validates stories with paragraph/question content', () => {
    const s = storySchema.parse({
      titleEn: 'A Day', titleFa: 'یک روز',
      paragraphs: [{ en: 'Ali wakes up.', fa: 'علی بیدار می‌شود.' }],
      questions: [{ prompt: 'Who wakes up?', options: ['Ali', 'Sara'], answerIndex: 0 }],
    });
    expect(s.xp).toBe(30);
    expect(s.isPublished).toBe(true);
    expect(storySchema.safeParse({ titleEn: 'A Day', titleFa: 'روز', paragraphs: [] }).success).toBe(false);
  });

  it('validates pronunciation items', () => {
    const p = pronunciationSchema.parse({ sound: '/θ/', word: 'think' });
    expect(p.category).toBe('consonant');
    expect(p.level).toBe('A1');
    expect(pronunciationSchema.safeParse({ sound: '', word: '' }).success).toBe(false);
  });

  it('slugify + uniqueId produce safe identifiers; zodErrorFa gives a Persian message', () => {
    expect(slugify('Verb “to be” (am / is / are)')).toBe('verb-to-be-am-is-are');
    expect(slugify('  !! ')).toBe('');
    const id = uniqueId('story');
    expect(id).toMatch(/^story-[a-z0-9]+$/);
    expect(id).not.toBe(uniqueId('story'));
    const parsed = storySchema.safeParse({ titleEn: 'x', titleFa: 'ی', paragraphs: [] });
    if (!parsed.success) expect(zodErrorFa(parsed.error)).toContain('paragraphs');
  });
});
