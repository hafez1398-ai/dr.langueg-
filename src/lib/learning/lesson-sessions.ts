import type { DB } from '@/lib/db';
import { safeJson, todayStr } from '@/lib/db';
import {
  gradeLessonSections,
  isGradedKind,
  type LessonSectionRow,
  type SubmittedAnswer,
  type GradedSection,
  type GradeResult,
} from './lesson-grading';
import { logActivity, recordSkillEvidence, type ActivityResult } from './engine';
import { markPlanItemDone, findNextLesson } from './planner';
import { getLessonSeed } from '@/content/curriculum';
import { clamp, uid } from '@/lib/utils';

/**
 * Lesson sessions — server-authoritative completion
 * ─────────────────────────────────────────────────
 * The lesson player grades one section at a time via `recordLessonAnswer`
 * (which stores the first answer per section in a `lesson_attempts` row) and
 * then completes the lesson by attempt id. The score, the skill evidence and
 * the XP are all derived from the stored answers — the client never reports
 * booleans or percentages.
 */

export interface LessonAttemptRow {
  id: string;
  user_id: number;
  lesson_id: string;
  answers_json: string;
  grade_json: string | null;
  result_json: string | null;
  created_at: string;
  completed_at: string | null;
  score: number | null;
}

export interface RecordAnswerInput {
  attemptId?: string;
  userId: number;
  lessonId: string;
  sectionId: number;
  answer:
    | { kind: 'choice'; index: number }
    | { kind: 'tokens'; tokens: string[] }
    | { kind: 'speak'; transcript: string };
}

export type RecordAnswerOutcome =
  | { ok: true; attemptId: string; result: GradedSection; alreadyAnswered: boolean }
  | { ok: false; status: number; message: string };

export interface CompleteLessonInput {
  attemptId?: string;
  userId: number;
  lessonId: string;
  timeSpentSec?: number;
}

export interface CompleteLessonOutcome {
  lessonId: string;
  score: number;
  bestScore: number;
  firstCompletion: boolean;
  xpAwarded: number;
  totalXp: number;
  streak: number;
  longestStreak: number;
  leveledUp: boolean;
  levelDown: boolean;
  level: string;
  newAchievements: ActivityResult['newAchievements'];
  vocabAdded: number;
  nextLesson: { id: string; title_fa: string } | null;
  day: string;
  answered: number;
  totalGraded: number;
}

function loadSections(db: DB, lessonId: string): LessonSectionRow[] {
  return db.prepare(`SELECT id, kind, sort_order, payload_json FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order, id`).all(lessonId) as LessonSectionRow[];
}

function loadAttempt(db: DB, attemptId: string, userId: number, lessonId: string): LessonAttemptRow | undefined {
  return db.prepare(`SELECT * FROM lesson_attempts WHERE id = ? AND user_id = ? AND lesson_id = ?`).get(attemptId, userId, lessonId) as LessonAttemptRow | undefined;
}

/**
 * Grade + store one section answer. First answer per section wins: resubmitting
 * the same section returns the originally graded result (no retry-and-keep-best).
 */
export function recordLessonAnswer(db: DB, input: RecordAnswerInput): RecordAnswerOutcome {
  const sections = loadSections(db, input.lessonId);
  const section = sections.find((s) => s.id === input.sectionId);
  if (!section) return { ok: false, status: 404, message: 'این بخش در درس پیدا نشد.' };
  if (!isGradedKind(section.kind)) return { ok: false, status: 400, message: 'این بخش نمره‌دار نیست.' };

  let attempt: LessonAttemptRow | undefined;
  if (input.attemptId) {
    attempt = loadAttempt(db, input.attemptId, input.userId, input.lessonId);
    if (!attempt) return { ok: false, status: 404, message: 'تلاش درس پیدا نشد.' };
    if (attempt.completed_at) {
      // A completed attempt is immutable; a retake starts a fresh attempt.
      return { ok: false, status: 409, message: 'این دورِ درس قبلاً ثبت شده است. برای تمرین دوباره، درس را از نو شروع کن.' };
    }
  }

  // Normalise + validate the submitted answer for this section kind.
  let submitted: SubmittedAnswer | null = null;
  const a = input.answer;
  if (!a || typeof a !== 'object') return { ok: false, status: 400, message: 'پاسخ نامعتبر است.' };
  if (section.kind === 'speak') {
    if (a.kind !== 'speak' || typeof a.transcript !== 'string') return { ok: false, status: 400, message: 'متن گفتار نامعتبر است.' };
    const transcript = a.transcript.trim().slice(0, 500);
    if (!transcript) return { ok: false, status: 400, message: 'صدایی شناسایی نشد. دوباره تلاش کن یا از این بخش رد شو.' };
    submitted = { sectionId: section.id, kind: 'speak', transcript };
  } else if (section.kind === 'build_sentence') {
    if (a.kind !== 'tokens' || !Array.isArray(a.tokens)) return { ok: false, status: 400, message: 'پاسخ نامعتبر است.' };
    const tokens = a.tokens.slice(0, 60).map((t) => String(t).slice(0, 60));
    submitted = { sectionId: section.id, kind: 'tokens', tokens };
  } else {
    if (a.kind !== 'choice' || !Number.isInteger(Number(a.index))) return { ok: false, status: 400, message: 'پاسخ نامعتبر است.' };
    submitted = { sectionId: section.id, kind: 'choice', index: Number(a.index) };
  }

  const existingAnswers = attempt ? safeJson<SubmittedAnswer[]>(attempt.answers_json, []) : [];
  const prev = existingAnswers.find((x) => x.sectionId === section.id);
  if (prev && attempt) {
    const regraded = gradeLessonSections(sections, [prev]);
    const result = regraded.results.find((r) => r.sectionId === section.id) ?? regraded.results[0];
    return { ok: true, attemptId: attempt.id, result, alreadyAnswered: true };
  }

  const gradedAll = gradeLessonSections(sections, [submitted]);
  const gradedSingle = gradedAll.results.find((r) => r.sectionId === section.id) ?? gradedAll.results[0];
  const answers = [...existingAnswers, submitted];

  if (!attempt) {
    const id = uid('att_');
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO lesson_attempts (id, user_id, lesson_id, answers_json, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      id, input.userId, input.lessonId, JSON.stringify(answers), now,
    );
    return { ok: true, attemptId: id, result: gradedSingle, alreadyAnswered: false };
  }

  db.prepare(`UPDATE lesson_attempts SET answers_json = ? WHERE id = ?`).run(JSON.stringify(answers), attempt.id);
  return { ok: true, attemptId: attempt.id, result: gradedSingle, alreadyAnswered: false };
}

/** Grade an attempt against its lesson's sections (pure, no writes). */
export function gradeAttempt(db: DB, attempt: LessonAttemptRow): GradeResult {
  const sections = loadSections(db, attempt.lesson_id);
  const answers = safeJson<SubmittedAnswer[]>(attempt.answers_json, []);
  return gradeLessonSections(sections, answers);
}

/**
 * Complete a lesson from the stored answers. Idempotent: replaying the same
 * attempt returns the stored result without double-awarding XP.
 */
export function completeLessonAttempt(db: DB, input: CompleteLessonInput): { ok: true; data: CompleteLessonOutcome } | { ok: false; status: number; message: string } {
  const lesson = db.prepare(`SELECT id, title_fa, xp, estimated_minutes, cefr FROM lessons WHERE id = ?`).get(input.lessonId) as
    | { id: string; title_fa: string; xp: number; estimated_minutes: number; cefr: string }
    | undefined;
  if (!lesson) return { ok: false, status: 404, message: 'درس پیدا نشد.' };

  const sections = loadSections(db, input.lessonId);
  const gradedCount = sections.filter((s) => isGradedKind(s.kind)).length;

  let attempt: LessonAttemptRow | undefined;
  if (input.attemptId) {
    attempt = loadAttempt(db, input.attemptId, input.userId, input.lessonId);
    if (!attempt) return { ok: false, status: 404, message: 'تلاش درس پیدا نشد.' };
    if (attempt.completed_at && attempt.result_json) {
      const stored = safeJson<CompleteLessonOutcome | null>(attempt.result_json, null);
      const current = db.prepare(`SELECT xp, streak, longest_streak FROM users WHERE id = ?`).get(input.userId) as { xp: number; streak: number; longest_streak: number } | undefined;
      if (stored) {
        return {
          ok: true,
          data: { ...stored, xpAwarded: 0, totalXp: current?.xp ?? stored.totalXp, streak: current?.streak ?? stored.streak, leveledUp: false, levelDown: false, newAchievements: [] },
        };
      }
    }
  }

  const grade = attempt ? gradeAttempt(db, attempt) : gradeLessonSections(sections, []);
  if (gradedCount > 0 && grade.answered === 0) {
    return { ok: false, status: 400, message: 'هنوز به هیچ بخش نمره‌دار این درس پاسخ نداده‌ای. حداقل یک تمرین را کامل کن.' };
  }

  const score = grade.score;
  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT status, score, attempts FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(input.userId, input.lessonId) as
    | { status: string; score: number; attempts: number }
    | undefined;
  const firstCompletion = !existing || existing.status !== 'completed';
  const bestScore = Math.max(existing?.score || 0, score);
  const timeSpent = clamp(Math.round(input.timeSpentSec || lesson.estimated_minutes * 60), 10, 3 * 3600);

  db.prepare(
    `INSERT INTO lesson_progress (user_id, lesson_id, status, progress, score, attempts, time_spent_sec, completed_at, updated_at)
     VALUES (?, ?, 'completed', 1, ?, 1, ?, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET
       status = 'completed', progress = 1, score = MAX(lesson_progress.score, excluded.score), attempts = lesson_progress.attempts + 1,
       time_spent_sec = time_spent_sec + excluded.time_spent_sec, completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
  ).run(input.userId, input.lessonId, score, timeSpent, now, now);

  // Skill evidence — only from sections that were actually answered this run.
  if (grade.vocab.n) recordSkillEvidence(db, input.userId, 'vocab', grade.vocab.sum / grade.vocab.n, 0.2);
  if (grade.listening.n) recordSkillEvidence(db, input.userId, 'listening', grade.listening.sum / grade.listening.n, 0.2);
  if (grade.speaking.n) recordSkillEvidence(db, input.userId, 'speaking', grade.speaking.sum / grade.speaking.n, 0.25);
  if (grade.grammar.n) recordSkillEvidence(db, input.userId, 'grammar', grade.grammar.sum / grade.grammar.n, 0.15);
  if (grade.answered > 0 && score > 0) recordSkillEvidence(db, input.userId, 'vocab', clamp(score, 0, 100), 0.05);

  // Add the lesson's vocabulary to the spaced-repetition queue.
  const seed = getLessonSeed(input.lessonId);
  let vocabAdded = 0;
  if (seed) {
    const findWord = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?)`);
    const ins = db.prepare(
      `INSERT OR IGNORE INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at, created_at) VALUES (?, ?, 'learning', 2.5, 0, 0, 0, ?, ?)`,
    );
    for (const w of seed.vocab) {
      const row = findWord.get(w) as { id: number } | undefined;
      if (!row) continue;
      const r = ins.run(input.userId, row.id, now, now);
      if (r.changes > 0) vocabAdded += 1;
    }
  }

  // XP: full reward on first completion, a smaller reward on retakes.
  const baseXp = lesson.xp || 20;
  const bonus = firstCompletion ? Math.round(baseXp * 0.5) + (score >= 85 ? 10 : 0) : Math.round(baseXp * 0.25);
  const minutes = Math.max(1, Math.min(60, Math.round(timeSpent / 60)));
  const activity = logActivity(db, input.userId, {
    kind: 'lesson',
    refId: input.lessonId,
    labelFa: `درس «${lesson.title_fa}»`,
    xp: baseXp + bonus,
    minutes,
    score,
  });

  markPlanItemDone(db, input.userId, `lesson-${input.lessonId}`);

  const nextRow = db
    .prepare(
      `SELECT l.id, l.title_fa FROM lessons l
       WHERE l.course_id = (SELECT course_id FROM lessons WHERE id = ?) AND l.sort_order > (SELECT sort_order FROM lessons WHERE id = ?)
         AND l.is_published = 1
       ORDER BY l.unit_id = (SELECT unit_id FROM lessons WHERE id = ?) DESC, l.sort_order, l.id
       LIMIT 1`,
    )
    .get(input.lessonId, input.lessonId, input.lessonId) as { id: string; title_fa: string } | undefined;
  const nextLesson = nextRow ?? (() => {
    const n = findNextLesson(db, input.userId, lesson.cefr);
    return n ? { id: n.id, title_fa: n.title_fa } : null;
  })();

  const outcome: CompleteLessonOutcome = {
    lessonId: input.lessonId,
    score,
    bestScore,
    firstCompletion,
    xpAwarded: activity.xpAwarded,
    totalXp: activity.totalXp,
    streak: activity.streak,
    longestStreak: activity.longestStreak,
    leveledUp: activity.leveledUp,
    levelDown: activity.levelDown,
    level: activity.level,
    newAchievements: activity.newAchievements,
    vocabAdded,
    nextLesson,
    day: todayStr(),
    answered: grade.answered,
    totalGraded: grade.totalGraded,
  };

  if (attempt) {
    db.prepare(`UPDATE lesson_attempts SET completed_at = ?, score = ?, grade_json = ?, result_json = ? WHERE id = ?`).run(
      now, score, JSON.stringify(grade), JSON.stringify(outcome), attempt.id,
    );
  }

  return { ok: true, data: outcome };
}
