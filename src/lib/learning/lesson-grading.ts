import { normalizeSentence } from '@/lib/client-utils';

/**
 * Server-side lesson grading
 * ──────────────────────────
 * The lesson player submits the learner's *answers* (section id + chosen
 * option index / ordered tokens / spoken transcript) instead of pre-computed
 * booleans. Grading happens here against the stored lesson sections, so a
 * client cannot claim a finished lesson without actually answering the
 * sections.
 *
 * Speaking sections are the one case the server cannot verify on its own:
 * speech recognition runs in the browser (Web Speech API). The server still
 * re-scores the transcript against the section's target sentence — the client
 * only reports *what text was heard*, never a score. This boundary is
 * documented in docs/production-roadmap.md.
 */

export interface LessonSectionRow {
  id: number;
  kind: string;
  sort_order: number;
  payload_json: string;
}

/** Section kinds that carry a graded answer. Info/cards/notes/grammar/dialogue are not graded. */
export function isGradedKind(kind: string): boolean {
  return kind === 'image_choose' || kind === 'listen_choose' || kind === 'build_sentence' || kind === 'fill_blank' || kind === 'speak';
}

export type SubmittedAnswer =
  | { sectionId: number; kind: 'choice'; index: number }
  | { sectionId: number; kind: 'tokens'; tokens: string[] }
  | { sectionId: number; kind: 'speak'; transcript: string }
  | { sectionId: number; kind: 'skip' };

export interface GradedSection {
  sectionId: number;
  kind: string;
  correct: boolean;
  /** 0..100 for speaking (partial), 100/0 for objective sections. */
  score: number;
  /** True when the section was submitted as skipped (no evidence, scored 0). */
  skipped: boolean;
}

export interface GradeResult {
  results: GradedSection[];
  /** Graded sections that were submitted (excluding skips). */
  answered: number;
  /** Total graded sections present in the lesson. */
  totalGraded: number;
  /** Every graded section received a valid submission. */
  complete: boolean;
  score: number;
  vocab: { sum: number; n: number };
  listening: { sum: number; n: number };
  speaking: { sum: number; n: number };
  grammar: { sum: number; n: number };
}

function safeJson<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/**
 * Score a spoken transcript against the target sentence: coverage of target
 * words (order-insensitive, punctuation-insensitive) with a small penalty for
 * wildly longer transcripts (guards against "spray and pray" answers).
 */
export function scoreSpokenTranscript(target: string, transcript: string): number {
  const targetWords = normalizeSentence(target).split(' ').filter(Boolean);
  const spokenWords = normalizeSentence(transcript).split(' ').filter(Boolean);
  if (!targetWords.length || !spokenWords.length) return 0;
  let matched = 0;
  const used = new Set<number>();
  for (const w of targetWords) {
    const idx = spokenWords.findIndex((s, i) => !used.has(i) && (s === w || s.replace(/[^a-z]/g, '') === w.replace(/[^a-z]/g, '')));
    if (idx >= 0) {
      used.add(idx);
      matched += 1;
    }
  }
  const coverage = matched / Math.max(1, targetWords.length);
  const extraRatio = Math.max(0, spokenWords.length - targetWords.length) / Math.max(1, targetWords.length);
  const penalty = Math.min(0.25, extraRatio * 0.1);
  return Math.max(0, Math.min(100, Math.round((coverage - penalty) * 100)));
}

/** Grade a lesson's graded sections from the learner's submitted answers. */
export function gradeLessonSections(sections: LessonSectionRow[], answers: SubmittedAnswer[]): GradeResult {
  const graded = sections.filter((s) => isGradedKind(s.kind));
  const bySection = new Map<number, SubmittedAnswer>();
  for (const a of answers) {
    if (a && typeof a.sectionId === 'number') bySection.set(a.sectionId, a);
  }

  const results: GradedSection[] = [];
  let total = 0;
  let count = 0;
  let answered = 0;
  const vocab = { sum: 0, n: 0 };
  const listening = { sum: 0, n: 0 };
  const speaking = { sum: 0, n: 0 };
  const grammar = { sum: 0, n: 0 };

  for (const sec of graded) {
    const payload = safeJson<Record<string, unknown>>(sec.payload_json, {});
    const ans = bySection.get(sec.id);
    let correct = false;
    let score = 0;
    let skipped = false;

    if (!ans || ans.kind === 'skip') {
      skipped = true;
    } else if (sec.kind === 'speak') {
      const target = String(payload.text || '');
      const transcript = ans.kind === 'speak' ? String(ans.transcript || '').trim() : '';
      if (transcript) {
        score = scoreSpokenTranscript(target, transcript);
        correct = score >= 60;
        answered += 1;
      } else {
        skipped = true;
      }
    } else if (ans.kind === 'choice') {
      const answerIndex = Number(payload.answerIndex ?? -1);
      const chosen = Number(ans.index);
      correct = Number.isInteger(chosen) && chosen >= 0 && chosen === answerIndex;
      score = correct ? 100 : 0;
      answered += 1;
    } else if (ans.kind === 'tokens') {
      const expected = Array.isArray(payload.answer) ? (payload.answer as unknown[]).map(String) : [];
      const chosen = Array.isArray(ans.tokens) ? ans.tokens.map(String) : [];
      correct = expected.length > 0 && normalizeSentence(chosen.join(' ')) === normalizeSentence(expected.join(' '));
      score = correct ? 100 : 0;
      answered += 1;
    } else {
      skipped = true;
    }

    results.push({ sectionId: sec.id, kind: sec.kind, correct, score, skipped });
    if (!skipped) {
      total += score;
      count += 1;
      if (sec.kind === 'image_choose' || sec.kind === 'vocab_card' || sec.kind === 'fill_blank') {
        vocab.sum += score;
        vocab.n += 1;
      }
      if (sec.kind === 'listen_choose') {
        listening.sum += score;
        listening.n += 1;
      }
      if (sec.kind === 'speak') {
        speaking.sum += score;
        speaking.n += 1;
      }
      if (sec.kind === 'grammar_note' || sec.kind === 'fill_blank') {
        grammar.sum += score;
        grammar.n += 1;
      }
    }
  }

  const score = count ? Math.round(total / count) : 0;
  return {
    results,
    answered,
    totalGraded: graded.length,
    complete: graded.length > 0 ? answered === graded.length : true,
    score,
    vocab,
    listening,
    speaking,
    grammar,
  };
}
