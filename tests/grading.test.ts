import { describe, it, expect, beforeEach } from 'vitest';
import type { DB } from '@/lib/db';
import { createMemoryDb, safeJson } from '@/lib/db';
import { ensureSkillRows } from '@/lib/learning/engine';
import {
  gradeLessonSections,
  scoreSpokenTranscript,
  isGradedKind,
  type LessonSectionRow,
} from '@/lib/learning/lesson-grading';
import { recordLessonAnswer, completeLessonAttempt } from '@/lib/learning/lesson-sessions';
import { createPracticeSession, recordPracticeAnswer, completePracticeSession } from '@/lib/learning/practice';
import { createReviewReceipt, gradeReviewCard, RECEIPT_TTL_MS } from '@/lib/learning/review';
import { signPayload, verifyPayload } from '@/lib/signing';
import { MIGRATIONS, migrate } from '@/lib/db/migrate';
import { SCHEMA_SQL } from '@/lib/db/schema';
import Database from 'better-sqlite3';

function makeUser(db: DB): number {
  const info = db.prepare(`INSERT INTO users (email, password_hash, name, role) VALUES (?, 'x', ?, 'student')`).run(`${Math.random().toString(36).slice(2)}@test.local`, 'تست');
  const id = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO profiles (user_id) VALUES (?)`).run(id);
  ensureSkillRows(db, id);
  return id;
}

function seedMiniLesson(db: DB): string {
  db.prepare(`INSERT INTO courses (id, cefr, title_fa, title_en, description_fa, sort_order) VALUES ('a1','A1','دوره','Course','توضیح',1)`).run();
  db.prepare(`INSERT INTO units (id, course_id, title_fa, title_en, sort_order) VALUES ('u1','a1','واحد','Unit',1)`).run();
  db.prepare(`INSERT INTO lessons (id, unit_id, course_id, title_fa, title_en, cefr, estimated_minutes, xp, sort_order) VALUES ('l1','u1','a1','درس','Lesson','A1',6,20,1)`).run();
  const ins = db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json) VALUES (?,?,?,?)`);
  ins.run('l1', 0, 'info', JSON.stringify({ titleFa: 'سلام', bodyFa: 'خوش آمدی' }));
  ins.run('l1', 1, 'image_choose', JSON.stringify({ prompt: 'تصویر؟', options: [{ word: 'apple' }, { word: 'book' }, { word: 'cat' }], answerIndex: 1 }));
  ins.run('l1', 2, 'listen_choose', JSON.stringify({ audioText: 'apple', options: ['apple', 'book', 'cat'], answerIndex: 0 }));
  ins.run('l1', 3, 'build_sentence', JSON.stringify({ tokens: ['is', 'This', 'my', 'house'], answer: ['This', 'is', 'my', 'house'] }));
  ins.run('l1', 4, 'fill_blank', JSON.stringify({ sentence: 'She ___ my sister.', options: ['am', 'is', 'are'], answerIndex: 1 }));
  ins.run('l1', 5, 'speak', JSON.stringify({ text: 'This is my house.' }));
  return 'l1';
}

describe('HMAC receipts (signing)', () => {
  it('round-trips a signed payload and rejects tampering + expiry', () => {
    const token = signPayload({ vocabId: 7, answerIndex: 2 }, 60_000);
    const verified = verifyPayload<{ vocabId: number; answerIndex: number }>(token);
    expect(verified?.vocabId).toBe(7);
    expect(verified?.answerIndex).toBe(2);
    // Tampered payload
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ vocabId: 7, answerIndex: 0, exp: Date.now() + 60_000 })).toString('base64url');
    expect(verifyPayload(`${forged}.${sig}`)).toBeNull();
    expect(verifyPayload(`${body}.${sig}x`)).toBeNull();
    expect(verifyPayload('garbage')).toBeNull();
    expect(verifyPayload(token.replace(/^./, (c) => (c === 'e' ? 'f' : 'e')))).toBeNull();
  });

  it('expires old tokens', () => {
    const token = signPayload({ x: 1 }, -1000);
    expect(verifyPayload(token)).toBeNull();
  });
});

describe('lesson grading (pure)', () => {
  const sections: LessonSectionRow[] = [
    { id: 1, kind: 'info', sort_order: 0, payload_json: '{}' },
    { id: 2, kind: 'image_choose', sort_order: 1, payload_json: JSON.stringify({ answerIndex: 1 }) },
    { id: 3, kind: 'build_sentence', sort_order: 2, payload_json: JSON.stringify({ answer: ['This', 'is', 'my', 'house'] }) },
    { id: 4, kind: 'speak', sort_order: 3, payload_json: JSON.stringify({ text: 'This is my house.' }) },
  ];

  it('grades objective + speaking sections and ignores non-graded kinds', () => {
    expect(isGradedKind('info')).toBe(false);
    expect(isGradedKind('vocab_card')).toBe(false);
    expect(isGradedKind('speak')).toBe(true);
    const res = gradeLessonSections(sections, [
      { sectionId: 2, kind: 'choice', index: 1 },
      { sectionId: 3, kind: 'tokens', tokens: ['this', 'is', 'my', 'house!'] },
      { sectionId: 4, kind: 'speak', transcript: 'this is my house' },
    ]);
    expect(res.complete).toBe(true);
    expect(res.totalGraded).toBe(3);
    expect(res.answered).toBe(3);
    expect(res.score).toBe(100);
    expect(res.vocab.n).toBe(1);
    expect(res.speaking.n).toBe(1);
  });

  it('scores wrong choices as 0 and treats skipped sections as unanswered', () => {
    const res = gradeLessonSections(sections, [
      { sectionId: 2, kind: 'choice', index: 0 },
      { sectionId: 3, kind: 'skip' },
    ]);
    expect(res.complete).toBe(false);
    expect(res.answered).toBe(1);
    expect(res.score).toBe(0);
    const none = gradeLessonSections(sections, []);
    expect(none.answered).toBe(0);
    expect(none.score).toBe(0);
    expect(none.complete).toBe(false);
  });

  it('scoreSpokenTranscript is coverage-based and penalises extra words', () => {
    expect(scoreSpokenTranscript('This is my house', 'this is my house')).toBe(100);
    expect(scoreSpokenTranscript('This is my house', 'this is')).toBe(50);
    expect(scoreSpokenTranscript('This is my house', '')).toBe(0);
    const verbose = scoreSpokenTranscript('This is my house', 'this is my house and also lots of totally unrelated words here');
    expect(verbose).toBeLessThan(100);
  });
});

describe('lesson sessions (DB-backed, server-authoritative)', () => {
  let db: DB;
  let lessonId: string;
  let userId: number;
  beforeEach(() => {
    db = createMemoryDb();
    userId = makeUser(db);
    lessonId = seedMiniLesson(db);
  });

  it('requires answers before completing and derives score/XP from stored answers', () => {
    // Completion with no answers must be rejected (the old endpoint trusted client booleans).
    const empty = completeLessonAttempt(db, { userId, lessonId, timeSpentSec: 120 });
    expect(empty.ok).toBe(false);

    const sections = db.prepare(`SELECT id, kind FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order`).all(lessonId) as Array<{ id: number; kind: string }>;
    const byKind = (k: string) => sections.find((s) => s.kind === k)!.id;

    const a1 = recordLessonAnswer(db, { userId, lessonId, sectionId: byKind('image_choose'), answer: { kind: 'choice', index: 1 } });
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const attemptId = a1.attemptId;
    expect(a1.result.correct).toBe(true);

    // Resubmitting the same section cannot turn a wrong answer right (first answer wins).
    const wrongFirst = recordLessonAnswer(db, { attemptId, userId, lessonId, sectionId: byKind('fill_blank'), answer: { kind: 'choice', index: 0 } });
    expect(wrongFirst.ok && wrongFirst.result.correct).toBe(false);
    const retry = recordLessonAnswer(db, { attemptId, userId, lessonId, sectionId: byKind('fill_blank'), answer: { kind: 'choice', index: 1 } });
    expect(retry.ok && retry.result.correct).toBe(false);
    expect(retry.ok && retry.alreadyAnswered).toBe(true);

    const r2 = recordLessonAnswer(db, { attemptId, userId, lessonId, sectionId: byKind('listen_choose'), answer: { kind: 'choice', index: 1 } });
    expect(r2.ok).toBe(true);
    const r3 = recordLessonAnswer(db, { attemptId, userId, lessonId, sectionId: byKind('build_sentence'), answer: { kind: 'tokens', tokens: ['This', 'is', 'my', 'house'] } });
    expect(r3.ok && r3.result.correct).toBe(true);
    const r4 = recordLessonAnswer(db, { attemptId, userId, lessonId, sectionId: byKind('speak'), answer: { kind: 'speak', transcript: 'this is my house' } });
    expect(r4.ok && r4.result.correct).toBe(true);

    const done = completeLessonAttempt(db, { attemptId, userId, lessonId, timeSpentSec: 200 });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    // 5 graded: image_choose ✔(100) listen_choose ✘(0) build ✔(100) fill ✘(0) speak ✔(100) → 60
    expect(done.data.score).toBe(60);
    expect(done.data.answered).toBe(5);
    expect(done.data.totalGraded).toBe(5);
    expect(done.data.xpAwarded).toBeGreaterThan(0);
    expect(done.data.firstCompletion).toBe(true);

    // Idempotent replay: no double XP.
    const userAfter = db.prepare(`SELECT xp FROM users WHERE id = ?`).get(userId) as { xp: number };
    const replay = completeLessonAttempt(db, { attemptId, userId, lessonId });
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.data.xpAwarded).toBe(0);
      expect(replay.data.totalXp).toBe(userAfter.xp);
    }
    const progress = db.prepare(`SELECT status, score FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(userId, lessonId) as { status: string; score: number };
    expect(progress.status).toBe('completed');
    expect(progress.score).toBe(60);
  });

  it('rejects invalid section answers and non-graded sections', () => {
    const sections = db.prepare(`SELECT id, kind FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order`).all(lessonId) as Array<{ id: number; kind: string }>;
    const infoId = sections.find((s) => s.kind === 'info')!.id;
    const speakId = sections.find((s) => s.kind === 'speak')!.id;
    const buildId = sections.find((s) => s.kind === 'build_sentence')!.id;
    expect(recordLessonAnswer(db, { userId, lessonId, sectionId: infoId, answer: { kind: 'choice', index: 0 } }).ok).toBe(false);
    expect(recordLessonAnswer(db, { userId, lessonId, sectionId: speakId, answer: { kind: 'speak', transcript: '   ' } }).ok).toBe(false);
    expect(recordLessonAnswer(db, { userId, lessonId, sectionId: buildId, answer: { kind: 'choice', index: 0 } }).ok).toBe(false);
    expect(recordLessonAnswer(db, { userId, lessonId, sectionId: 99999, answer: { kind: 'choice', index: 0 } }).ok).toBe(false);
  });

  it('prevents completing another user’s attempt', () => {
    const sections = db.prepare(`SELECT id, kind FROM lesson_sections WHERE lesson_id = ? AND kind = 'image_choose'`).all(lessonId) as Array<{ id: number; kind: string }>;
    const other = makeUser(db);
    const rec = recordLessonAnswer(db, { userId, lessonId, sectionId: sections[0].id, answer: { kind: 'choice', index: 1 } });
    expect(rec.ok).toBe(true);
    if (!rec.ok) return;
    const stolen = completeLessonAttempt(db, { attemptId: rec.attemptId, userId: other, lessonId, timeSpentSec: 60 });
    expect(stolen.ok).toBe(false);
  });
});

describe('practice sessions (server-authoritative)', () => {
  let db: DB;
  let userId: number;
  function seedQuestions(db: DB): number[] {
    const ins = db.prepare(`INSERT INTO questions (kind, skill, cefr, prompt, options_json, answer_json, explanation_fa, source, is_active) VALUES ('mcq', ?, 'A1', ?, ?, ?, 'توضیح', 'practice', 1)`);
    const ids: number[] = [];
    const rows: Array<[string, string, string[], string]> = [
      ['vocab', 'معنی apple؟', ['سیب', 'کتاب'], 'سیب'],
      ['vocab', 'معنی book؟', ['سیب', 'کتاب'], 'کتاب'],
      ['grammar', 'She ___ my sister.', ['am', 'is'], 'is'],
    ];
    for (const [skill, prompt, options, answer] of rows) {
      const info = ins.run(skill, prompt, JSON.stringify(options), JSON.stringify(answer));
      ids.push(Number(info.lastInsertRowid));
    }
    return ids;
  }

  beforeEach(() => {
    db = createMemoryDb();
    userId = makeUser(db);
  });

  it('grades only questions in the session and derives the final score from stored answers', () => {
    const qids = seedQuestions(db);
    const sessionId = createPracticeSession(db, userId, 'mixed', qids);

    const a1 = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[0], answerIndex: 0, timeMs: 1200 });
    expect(a1.ok && a1.data.correct).toBe(true);
    const a2 = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[1], answerIndex: 0, timeMs: 2000 }); // chose «سیب», answer is «کتاب»
    expect(a2.ok && a2.data.correct).toBe(false);
    const a3 = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[2], answerIndex: 1, timeMs: 900 });
    expect(a3.ok && a3.data.correct).toBe(true);

    // Re-answering returns the stored result (cannot flip to correct).
    const again = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[1], answerIndex: 1, timeMs: 100 }); // tries to flip to correct
    expect(again.ok && again.data.correct).toBe(false);
    expect(again.ok && again.data.alreadyAnswered).toBe(true);

    const done = completePracticeSession(db, { sessionId, userId, minutes: 3 });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.data.total).toBe(3);
    expect(done.data.answered).toBe(3);
    expect(done.data.correct).toBe(2);
    expect(done.data.score).toBe(67);
    expect(done.data.replayed).toBe(false);

    // Replay is idempotent.
    const replay = completePracticeSession(db, { sessionId, userId });
    expect(replay.ok && replay.data.replayed).toBe(true);
    // Answers after completion are rejected.
    const late = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[0], answerIndex: 1, timeMs: 100 });
    expect(late.ok).toBe(false);
  });

  it('rejects foreign questions, other users’ sessions, and empty completion', () => {
    const qids = seedQuestions(db);
    const sessionId = createPracticeSession(db, userId, 'vocab', qids.slice(0, 2));
    const notInSession = recordPracticeAnswer(db, { sessionId, userId, questionId: qids[2], answerIndex: 1, timeMs: 100 });
    expect(notInSession.ok).toBe(false);

    const session2 = createPracticeSession(db, userId, 'vocab', qids.slice(0, 2));
    const other = makeUser(db);
    const foreign = recordPracticeAnswer(db, { sessionId: session2, userId: other, questionId: qids[0], answerIndex: 0, timeMs: 100 });
    expect(foreign.ok).toBe(false);

    const empty = completePracticeSession(db, { sessionId, userId });
    expect(empty.ok).toBe(false);
    expect(completePracticeSession(db, { sessionId: 'nope', userId })).toEqual({ ok: false, status: 404, message: expect.any(String) });
  });
});

describe('database migrations', () => {
  it('defines ordered, unique migration versions and applies them idempotently', () => {
    const versions = MIGRATIONS.map((m) => m.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
    expect(Math.min(...versions)).toBe(1);

    // Raw in-memory DB with only the base schema (no migrations applied yet),
    // mirroring a legacy production database before the first deploy.
    const db = new Database(':memory:') as unknown as DB;
    db.exec(SCHEMA_SQL);
    const created = db.prepare(`INSERT INTO users (email, password_hash, name) VALUES ('m@test.local', 'x', 'M')`).run();
    const first = migrate(db, { quiet: true });
    expect(first.applied).toContain(1);
    const again = migrate(db, { quiet: true });
    expect(again.applied).toEqual([]);
    expect(Number((db.prepare(`PRAGMA user_version`).get() as { user_version: number }).user_version)).toBe(Math.max(...versions));
    // existing rows survive migration
    const user = db.prepare(`SELECT name FROM users WHERE id = ?`).get(Number(created.lastInsertRowid)) as { name: string };
    expect(user.name).toBe('M');
    // new grading tables exist
    expect(() => db.prepare(`SELECT COUNT(*) c FROM practice_sessions`).get()).not.toThrow();
    expect(() => db.prepare(`SELECT COUNT(*) c FROM review_receipts`).get()).not.toThrow();
    expect(() => db.prepare(`SELECT COUNT(*) c FROM lesson_attempts`).get()).not.toThrow();
    const cols = db.prepare(`PRAGMA table_info(lessons)`).all() as Array<{ name: string }>;
    expect(cols.some((c) => c.name === 'is_custom')).toBe(true);
    // M2 additions: admin-created vocabulary flag + session-revocation counter
    const vocabCols = db.prepare(`PRAGMA table_info(vocabulary)`).all() as Array<{ name: string }>;
    expect(vocabCols.some((c) => c.name === 'is_custom')).toBe(true);
    const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
    expect(userCols.some((c) => c.name === 'token_version')).toBe(true);
  });
});

describe('vocabulary review receipts (server-authoritative)', () => {
  let db: DB;
  let userId: number;
  let vocabId: number;
  beforeEach(() => {
    db = createMemoryDb();
    userId = makeUser(db);
    const info = db.prepare(`INSERT INTO vocabulary (word, ipa, meaning_fa, level) VALUES ('apple', '/ˈæp.əl/', 'سیب', 'A1')`).run();
    vocabId = Number(info.lastInsertRowid);
    db.prepare(`INSERT INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at) VALUES (?, ?, 'learning', 2.5, 0, 0, 0, ?)`).run(
      userId, vocabId, new Date(Date.now() - 60_000).toISOString(),
    );
  });

  it('grades from the receipt, marks it single-use, and schedules the card', () => {
    const receiptId = createReviewReceipt(db, userId, vocabId, 2, 4);
    const okRes = gradeReviewCard(db, { userId, receiptId, choiceIndex: 2, timeMs: 1500 });
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;
    expect(okRes.data.correct).toBe(true);
    expect(okRes.data.correctIndex).toBe(2);
    expect(okRes.data.scheduledDays).toBeGreaterThanOrEqual(1);
    const uv = db.prepare(`SELECT correct_count, wrong_count, repetitions FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?`).get(userId, vocabId) as
      { correct_count: number; wrong_count: number; repetitions: number };
    expect(uv.correct_count).toBe(1);
    expect(uv.wrong_count).toBe(0);
    expect(uv.repetitions).toBe(1);

    // Replay is rejected — a receipt cannot be graded twice.
    const replay = gradeReviewCard(db, { userId, receiptId, choiceIndex: 2, timeMs: 1500 });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.status).toBe(409);
  });

  it('treats a wrong choice as incorrect and resets the chain', () => {
    const receiptId = createReviewReceipt(db, userId, vocabId, 2, 4);
    const res = gradeReviewCard(db, { userId, receiptId, choiceIndex: 0, timeMs: 2000 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.correct).toBe(false);
    expect(res.data.status).toBe('learning');
    const uv = db.prepare(`SELECT correct_count, wrong_count, lapses, repetitions FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?`).get(userId, vocabId) as
      { correct_count: number; wrong_count: number; lapses: number; repetitions: number };
    expect(uv.wrong_count).toBe(1);
    expect(uv.correct_count).toBe(0);
    expect(uv.lapses).toBe(1);
    expect(uv.repetitions).toBe(0);
    const skill = db.prepare(`SELECT score FROM user_skill_levels WHERE user_id = ? AND skill = 'vocab'`).get(userId) as { score: number };
    expect(skill.score).toBeLessThan(25); // EMA toward 25 from 0
  });

  it('rejects out-of-range indices, foreign receipts, expired receipts and unknown vocab', () => {
    const receiptId = createReviewReceipt(db, userId, vocabId, 1, 4);
    const outOfRange = gradeReviewCard(db, { userId, receiptId, choiceIndex: 9, timeMs: 100 });
    expect(outOfRange.ok && outOfRange.data.correct).toBe(false);
    const usedReceipt = createReviewReceipt(db, userId, vocabId, 1, 4);
    const other = makeUser(db);
    const foreign = gradeReviewCard(db, { userId: other, receiptId: usedReceipt, choiceIndex: 1, timeMs: 100 });
    expect(foreign.ok).toBe(false);

    // Backdate the receipt to simulate expiry.
    db.prepare(`UPDATE review_receipts SET created_at = ? WHERE id = ?`).run(new Date(Date.now() - RECEIPT_TTL_MS - 1000).toISOString(), usedReceipt);
    const expired = gradeReviewCard(db, { userId, receiptId: usedReceipt, choiceIndex: 1, timeMs: 100 });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.status).toBe(410);

    // Receipt for a word that is not in the learner's review queue.
    const info = db.prepare(`INSERT INTO vocabulary (word, meaning_fa, level) VALUES ('book', 'کتاب', 'A1')`).run();
    const extraReceipt = createReviewReceipt(db, userId, Number(info.lastInsertRowid), 0, 4);
    const notInQueue = gradeReviewCard(db, { userId, receiptId: extraReceipt, choiceIndex: 0, timeMs: 100 });
    expect(notInQueue.ok).toBe(false);
    if (!notInQueue.ok) expect(notInQueue.status).toBe(404);
  });
});
