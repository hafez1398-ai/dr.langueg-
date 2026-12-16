import { describe, it, expect, beforeEach } from 'vitest';
import type { DB } from '@/lib/db';
import { createMemoryDb } from '@/lib/db';
import { ensureSkillRows, logActivity, recordSkillEvidence, getReadiness } from '@/lib/learning/engine';
import {
  assessLevel,
  syncUserLevel,
  decaySkillScore,
  lessonsRequiredFor,
  PROMOTION_RULES,
  SKILL_DECAY_HALF_LIFE_DAYS,
  resetLearnerLevel,
  getLevelReset,
} from '@/lib/learning/level';

function makeUser(db: DB, opts: { level?: string; placement?: string | null } = {}): number {
  const info = db
    .prepare(`INSERT INTO users (email, password_hash, name, role, level, placement_level) VALUES (?, 'x', ?, 'student', ?, ?)`)
    .run(`${Math.random().toString(36).slice(2)}@test.local`, 'تست', opts.level ?? 'A1', opts.placement ?? null);
  const id = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO profiles (user_id) VALUES (?)`).run(id);
  ensureSkillRows(db, id);
  return id;
}

/** Insert the minimal curriculum spine (course → unit → lessons) for a CEFR level. */
function addLessons(db: DB, cefr: string, count: number): string[] {
  const cid = cefr.toLowerCase();
  db.prepare(
    `INSERT OR IGNORE INTO courses (id, cefr, title_fa, title_en, description_fa) VALUES (?, ?, ?, ?, '')`,
  ).run(cid, cefr, `دوره ${cefr}`, `Course ${cefr}`);
  const unitId = `${cid}-u1`;
  db.prepare(
    `INSERT OR IGNORE INTO units (id, course_id, title_fa, title_en) VALUES (?, ?, ?, ?)`,
  ).run(unitId, cid, `واحد ${cefr}`, `Unit ${cefr}`);
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const id = `${cid}-l${i + 1}`;
    db.prepare(
      `INSERT OR IGNORE INTO lessons (id, unit_id, course_id, title_fa, title_en, cefr) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, unitId, cid, `درس ${i + 1}`, `Lesson ${i + 1}`, cefr);
    ids.push(id);
  }
  return ids;
}

function setSkills(db: DB, userId: number, score: number, opts: { only?: string[]; at?: string } = {}): void {
  ensureSkillRows(db, userId);
  const skills = opts.only ?? ['vocab', 'grammar', 'listening', 'speaking', 'reading', 'pronunciation'];
  for (const skill of skills) {
    db.prepare(`UPDATE user_skill_levels SET score = ? WHERE user_id = ? AND skill = ?`).run(score, userId, skill);
  }
}

function completeLessons(db: DB, userId: number, lessonIds: string[], at?: string): void {
  const ts = at ?? new Date().toISOString();
  for (const id of lessonIds) {
    db.prepare(
      `INSERT OR REPLACE INTO lesson_progress (user_id, lesson_id, status, progress, score, attempts, completed_at, updated_at) VALUES (?, ?, 'completed', 1, 90, 1, ?, ?)`,
    ).run(userId, id, ts, ts);
  }
}

function addQuestion(db: DB, skill: string, cefr = 'A1'): number {
  const info = db
    .prepare(`INSERT INTO questions (kind, skill, cefr, prompt, source) VALUES ('mcq', ?, ?, 'q', 'practice')`)
    .run(skill, cefr);
  return Number(info.lastInsertRowid);
}

function addAttempts(db: DB, userId: number, skill: string, count: number, correct: number, at?: string): void {
  const qid = addQuestion(db, skill);
  const ts = at ?? new Date().toISOString();
  for (let i = 0; i < count; i++) {
    db.prepare(`INSERT INTO question_attempts (user_id, question_id, context, correct, created_at) VALUES (?, ?, 'practice', ?, ?)`).run(
      userId, qid, i < correct ? 1 : 0, ts,
    );
  }
}

function addActiveDays(db: DB, userId: number, days: number): void {
  const base = Date.now();
  for (let i = 0; i < days; i++) {
    const d = new Date(base - i * 86_400_000).toISOString().slice(0, 10);
    const ts = new Date(base - i * 86_400_000).toISOString();
    db.prepare(`INSERT INTO activity_log (user_id, kind, label_fa, xp, minutes, day, created_at) VALUES (?, 'lesson', 'فعالیت', 10, 5, ?, ?)`).run(userId, d, ts);
  }
}

describe('proof-based level engine', () => {
  let db: DB;
  beforeEach(() => {
    db = createMemoryDb();
  });

  it('keeps a fresh learner at A1 without any activity', () => {
    const uid = makeUser(db);
    const a = assessLevel(db, uid);
    expect(a.currentLevel).toBe('A1');
    expect(a.baselineLevel).toBe('A1');
    expect(a.proposedLevel).toBe('A1');
    expect(a.direction).toBe('same');
    expect(a.readyForNext).toBe(false);
    expect(a.requirements.length).toBe(5);
    // No practice evidence yet → only the (content-less) lesson requirement is not blocking
    expect(a.requirements.find((r) => r.id === 'evidence')!.met).toBe(false);
    expect(a.requirements.find((r) => r.id === 'skills')!.met).toBe(false);
    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(false);
    expect(sync.level).toBe('A1');
  });

  it('a single review activity never raises the level', () => {
    const uid = makeUser(db);
    recordSkillEvidence(db, uid, 'vocab', 100, 0.25);
    recordSkillEvidence(db, uid, 'grammar', 100, 0.25);
    const res = logActivity(db, uid, { kind: 'review', labelFa: 'مرور', xp: 15, minutes: 4, score: 100 });
    expect(res.leveledUp).toBe(false);
    const user = db.prepare(`SELECT level FROM users WHERE id = ?`).get(uid) as { level: string };
    expect(user.level).toBe('A1');
  });

  it('promotes only when every proof requirement is met', () => {
    const uid = makeUser(db);
    const lessons = addLessons(db, 'A1', 10);
    setSkills(db, uid, 78);
    completeLessons(db, uid, lessons.slice(0, lessonsRequiredFor(10)));
    addActiveDays(db, uid, PROMOTION_RULES.A1!.minDays);
    addAttempts(db, uid, 'vocab', 65, 65); // points = 65 + 4 lessons × 10 = 105; accuracy 100%

    const full = assessLevel(db, uid);
    expect(full.evidence.points).toBeGreaterThanOrEqual(PROMOTION_RULES.A1!.minPoints);
    expect(full.requirements.every((r) => r.met)).toBe(true);
    expect(full.proposedLevel).toBe('A2');
    expect(full.direction).toBe('up');

    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(true);
    expect(sync.level).toBe('A2');
    expect(sync.direction).toBe('up');
    const notif = db.prepare(`SELECT title_fa FROM notifications WHERE user_id = ? AND kind = 'level'`).all(uid) as Array<{ title_fa: string }>;
    expect(notif.length).toBe(1);
    expect(notif[0].title_fa).toContain('A2');
  });

  it('does not promote when a skill is below its threshold', () => {
    const uid = makeUser(db);
    const lessons = addLessons(db, 'A1', 10);
    setSkills(db, uid, 80);
    setSkills(db, uid, 20, { only: ['speaking'] }); // one weak skill blocks the promotion
    completeLessons(db, uid, lessons.slice(0, 5));
    addActiveDays(db, uid, 6);
    addAttempts(db, uid, 'vocab', 60, 58);

    const a = assessLevel(db, uid);
    const skillsReq = a.requirements.find((r) => r.id === 'skills')!;
    expect(skillsReq.met).toBe(false);
    expect(a.gaps.some((g) => g.skill === 'speaking')).toBe(true);
    expect(a.proposedLevel).toBe('A1');
    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(false);
  });

  it('does not promote when the evidence volume, days or current-level lessons are missing', () => {
    const uid = makeUser(db);
    addLessons(db, 'A1', 10);
    setSkills(db, uid, 80);

    // Skills fine but nothing else → not promoted.
    expect(assessLevel(db, uid).proposedLevel).toBe('A1');

    // Enough quiz answers + days, but no lessons completed.
    addActiveDays(db, uid, 6);
    addAttempts(db, uid, 'vocab', 70, 68);
    const noLessons = assessLevel(db, uid);
    expect(noLessons.requirements.find((r) => r.id === 'lessons')!.met).toBe(false);
    expect(noLessons.proposedLevel).toBe('A1');

    // A few lessons but not the required share.
    const lessons = db.prepare(`SELECT id FROM lessons WHERE cefr = 'A1' ORDER BY id`).all() as Array<{ id: string }>;
    completeLessons(db, uid, [lessons[0].id]);
    expect(assessLevel(db, uid).proposedLevel).toBe('A1');

    // Complete the required lessons → promotion now proven.
    completeLessons(db, uid, lessons.slice(0, lessonsRequiredFor(10)).map((l) => l.id));
    expect(assessLevel(db, uid).proposedLevel).toBe('A2');
  });

  it('does not promote when recent accuracy is poor', () => {
    const uid = makeUser(db);
    const lessons = addLessons(db, 'A1', 10);
    setSkills(db, uid, 80);
    completeLessons(db, uid, lessons.slice(0, 8));
    addActiveDays(db, uid, 8);
    addAttempts(db, uid, 'vocab', 120, 40); // ~33% accuracy
    const a = assessLevel(db, uid);
    const acc = a.requirements.find((r) => r.id === 'accuracy')!;
    expect(acc.met).toBe(false);
    expect(a.proposedLevel).toBe('A1');
  });

  it('corrects a level that was granted without proof back to the placement baseline', () => {
    // Mirrors the bug: placement A2, level jumped to B1 with weak skills.
    const uid = makeUser(db, { level: 'B1', placement: 'A2' });
    setSkills(db, uid, 45);
    setSkills(db, uid, 68, { only: ['vocab'] });
    addActiveDays(db, uid, 11);
    addAttempts(db, uid, 'vocab', 40, 30);

    const a = assessLevel(db, uid);
    expect(a.baselineLevel).toBe('A2');
    expect(a.proposedLevel).toBe('A2');
    expect(a.direction).toBe('down');

    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(true);
    expect(sync.level).toBe('A2');
    expect(sync.direction).toBe('down');
    const user = db.prepare(`SELECT level FROM users WHERE id = ?`).get(uid) as { level: string };
    expect(user.level).toBe('A2');
  });

  it('never drops below the placement baseline', () => {
    const uid = makeUser(db, { level: 'C1', placement: 'C1' });
    setSkills(db, uid, 5); // no skills at all, but placement measured C1
    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(false);
    expect(sync.level).toBe('C1');
    const a = assessLevel(db, uid);
    expect(a.proposedLevel).toBe('C1');
    expect(a.baselineLevel).toBe('C1');
  });

  it('decays unexercised skill mastery over time', () => {
    const now = Date.parse('2026-12-14T00:00:00Z');
    const fresh = new Date(now - 5 * 86_400_000).toISOString();
    const old = new Date(now - 6 * SKILL_DECAY_HALF_LIFE_DAYS * 86_400_000).toISOString();
    expect(decaySkillScore(80, fresh, now)).toBeGreaterThan(70);
    // six half-lives → 80 * 0.5^6 ≈ 1.25
    expect(decaySkillScore(80, old, now)).toBeLessThan(2);
    expect(decaySkillScore(80, null, now)).toBe(80); // unknown date: no decay
  });

  it('demotes an idle promoted learner when decayed skills no longer back the level', () => {
    const uid = makeUser(db, { level: 'B1', placement: 'A2' });
    setSkills(db, uid, 80);
    const old = new Date(Date.now() - 8 * SKILL_DECAY_HALF_LIFE_DAYS * 86_400_000).toISOString();
    for (const skill of ['vocab', 'grammar', 'listening', 'reading']) {
      addAttempts(db, uid, skill, 1, 1, old);
    }
    // speaking & pronunciation evidence comes from pronunciation attempts / conversations
    db.prepare(`INSERT INTO pronunciation_items (id, sound, word) VALUES ('pi1', 'th', 'think')`).run();
    db.prepare(`INSERT INTO pronunciation_attempts (user_id, item_id, score, created_at) VALUES (?, 'pi1', 90, ?)`).run(uid, old);
    const a = assessLevel(db, uid);
    // Effective scores collapsed via decay → no longer meets skill thresholds
    expect(a.skills.every((s) => s.effective < 10)).toBe(true);
    expect(a.proposedLevel).toBe('A2');
    const sync = syncUserLevel(db, uid);
    expect(sync.level).toBe('A2');
    expect(sync.direction).toBe('down');
  });

  it('readiness in the engine reflects the proof engine', () => {
    const uid = makeUser(db);
    const r = getReadiness(db, uid);
    expect(r.ready).toBe(false);
    expect(r.nextLevel).toBe('A2');
    expect(r.overall).toBe(0);
  });

  it('computes the required share of current-level lessons sensibly', () => {
    expect(lessonsRequiredFor(0)).toBe(0);
    expect(lessonsRequiredFor(15)).toBe(6);
    expect(lessonsRequiredFor(11)).toBe(5);
    expect(lessonsRequiredFor(9)).toBe(4);
    expect(lessonsRequiredFor(7)).toBe(3);
    expect(lessonsRequiredFor(3)).toBe(2);
  });
});

describe('start from zero (level reset)', () => {
  let db: DB;
  beforeEach(() => {
    db = createMemoryDb();
  });

  /** Reproduce the live situation: placement A2, skills, evidence, history. */
  function seededA2User(d: DB): number {
    const uid = makeUser(d, { level: 'A2', placement: 'A2' });
    const lessons = addLessons(d, 'A1', 10);
    setSkills(d, uid, 45);
    setSkills(d, uid, 68, { only: ['vocab'] });
    // Everything below happened BEFORE the reset (an hour ago).
    const past = new Date(Date.now() - 3600_000).toISOString();
    completeLessons(d, uid, lessons.slice(0, 2), past);
    for (let i = 1; i <= 11; i++) {
      const ts = new Date(Date.now() - i * 86_400_000).toISOString();
      d.prepare(`INSERT INTO activity_log (user_id, kind, label_fa, xp, minutes, day, created_at) VALUES (?, 'lesson', 'فعالیت', 10, 5, ?, ?)`).run(
        uid, ts.slice(0, 10), ts,
      );
    }
    addAttempts(d, uid, 'vocab', 40, 30, past);
    // a reviewed vocab card (cumulative review counters)
    d.prepare(`INSERT INTO vocabulary (word, meaning_fa) VALUES ('book', 'کتاب')`).run();
    d.prepare(
      `INSERT INTO user_vocabulary (user_id, vocab_id, status, correct_count, wrong_count, last_reviewed_at, due_at, created_at)
       VALUES (?, 1, 'review', 5, 1, ?, ?, ?)`,
    ).run(uid, past, past, past);
    return uid;
  }

  it('resets level, placement floor and skill mastery to A1 / zero', () => {
    const uid = seededA2User(db);
    const res = resetLearnerLevel(db, uid);
    expect(res.level).toBe('A1');
    expect(res.previousLevel).toBe('A2');
    expect(res.previousBaseline).toBe('A2');
    const u = db.prepare(`SELECT level, placement_level FROM users WHERE id = ?`).get(uid) as { level: string; placement_level: string | null };
    expect(u.level).toBe('A1');
    expect(u.placement_level).toBe('A1');
    const scores = db.prepare(`SELECT score FROM user_skill_levels WHERE user_id = ?`).all(uid) as Array<{ score: number }>;
    expect(scores.every((s) => s.score === 0)).toBe(true);
    expect(getLevelReset(db, uid)?.at).toBe(res.resetAt);
  });

  it('reopening the app right after the reset never advances the level', () => {
    const uid = seededA2User(db);
    resetLearnerLevel(db, uid);
    // Every app load calls syncUserLevel (auth/me, dashboard, profile, stats).
    for (let i = 0; i < 5; i++) {
      const sync = syncUserLevel(db, uid);
      expect(sync.changed).toBe(false);
      expect(sync.level).toBe('A1');
    }
    const u = db.prepare(`SELECT level, placement_level FROM users WHERE id = ?`).get(uid) as { level: string; placement_level: string };
    expect(u.level).toBe('A1');
    expect(u.placement_level).toBe('A1');
    const a = assessLevel(db, uid);
    expect(a.baselineLevel).toBe('A1');
    expect(a.proposedLevel).toBe('A1');
    expect(a.direction).toBe('same');
    expect(a.readyForNext).toBe(false);
  });

  it('ignores evidence gathered before the reset (only new work counts)', () => {
    const uid = seededA2User(db);
    resetLearnerLevel(db, uid);
    const a = assessLevel(db, uid);
    expect(a.resetAt).toBeTruthy();
    expect(a.evidence.points).toBe(0);
    expect(a.evidence.activeDays).toBe(0);
    expect(a.evidence.lessonsCompleted).toBe(0);
    expect(a.evidence.vocabReviews).toBe(0);
    expect(a.evidence.questionAttempts).toBe(0);
    expect(a.evidence.accuracySample).toBe(0);
    expect(a.skills.every((s) => s.raw === 0 && s.effective === 0)).toBe(true);
    expect(a.requirements.find((r) => r.id === 'evidence')!.have).toBe(0);
    expect(a.requirements.find((r) => r.id === 'skills')!.have).toBe(0);
  });

  it('real new practice after the reset can still promote again', () => {
    const uid = seededA2User(db);
    resetLearnerLevel(db, uid);
    const resetMs = new Date(getLevelReset(db, uid)!.at).getTime();
    const fresh = (offsetMs: number) => new Date(resetMs + offsetMs).toISOString();

    // New work from now on — enough for A1 → A2 proof. Everything is stamped
    // after the reset moment (a real learner would need days, stamped here).
    setSkills(db, uid, 78);
    const lessons = db.prepare(`SELECT id FROM lessons WHERE cefr = 'A1' ORDER BY id`).all() as Array<{ id: string }>;
    completeLessons(db, uid, lessons.slice(0, lessonsRequiredFor(10)).map((l) => l.id), fresh(1000));
    for (let i = 0; i < PROMOTION_RULES.A1!.minDays; i++) {
      const ts = fresh(2000 + i * 60_000);
      db.prepare(`INSERT INTO activity_log (user_id, kind, label_fa, xp, minutes, day, created_at) VALUES (?, 'lesson', 'فعالیت جدید', 10, 5, ?, ?)`).run(
        uid, `new-day-${i}`, ts,
      );
    }
    addAttempts(db, uid, 'vocab', 65, 65, fresh(500_000));
    const a = assessLevel(db, uid);
    expect(a.evidence.activeDays).toBe(PROMOTION_RULES.A1!.minDays);
    expect(a.proposedLevel).toBe('A2');
    const sync = syncUserLevel(db, uid);
    expect(sync.changed).toBe(true);
    expect(sync.level).toBe('A2');
    expect(sync.direction).toBe('up');
  });

  it('keeps the user history intact (activity log, XP, achievements, progress rows)', () => {
    const uid = seededA2User(db);
    resetLearnerLevel(db, uid);
    const count = (sql: string) => (db.prepare(sql).get(uid) as { c: number }).c;
    expect(count(`SELECT COUNT(*) c FROM activity_log WHERE user_id = ?`)).toBeGreaterThan(0);
    expect(count(`SELECT COUNT(*) c FROM lesson_progress WHERE user_id = ?`)).toBe(2);
    expect(count(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ?`)).toBe(1);
  });
});
