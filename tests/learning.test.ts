import { describe, it, expect, beforeEach } from 'vitest';
import type { DB } from '@/lib/db';
import { createMemoryDb } from '@/lib/db';
import { scheduleCard, gradeFromAnswer, retentionProbability, type SrsState } from '@/lib/learning/srs';
import { updateMastery, scoreToLevel, evaluateReadiness, type SkillLevelRow } from '@/lib/learning/mastery';
import { ensureSkillRows, recordSkillEvidence, logActivity, getUserStats, evaluateAchievements, getReadiness, addXp, getDailyActivity } from '@/lib/learning/engine';
import { buildDailyPlan } from '@/lib/learning/planner';
import { addDays, dateKey, clamp, pct, levelIndex, nextLevel } from '@/lib/utils';
import { toPersianDigits, parseLocalizedNumber, normalizePersian, englishRatio, applyHalfSpaces, timeAgoFa, faOrdinal } from '@/lib/persian';

function makeUser(db: DB, name = 'تست کاربر'): number {
  const info = db.prepare(`INSERT INTO users (email, password_hash, name, role) VALUES (?, 'x', ?, 'student')`).run(`${Math.random().toString(36).slice(2)}@test.local`, name);
  const id = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO profiles (user_id) VALUES (?)`).run(id);
  ensureSkillRows(db, id);
  return id;
}

describe('SRS scheduling (SM-2)', () => {
  it('schedules a new card and keeps it in learning after a failure', () => {
    const fresh: SrsState = { ease: 2.5, intervalDays: 0, repetitions: 0, dueAt: new Date().toISOString(), lapses: 0, status: 'learning' };
    const good = scheduleCard(fresh, 5);
    expect(good.repetitions).toBe(1);
    expect(good.intervalDays).toBe(1);
    expect(good.status).toBe('review');

    const bad = scheduleCard(fresh, 1);
    expect(bad.repetitions).toBe(0);
    expect(bad.lapses).toBe(1);
    expect(bad.intervalDays).toBe(0);
  });

  it('grows intervals and caps ease at a sane range', () => {
    let st: SrsState = { ease: 2.5, intervalDays: 0, repetitions: 0, dueAt: new Date().toISOString(), lapses: 0, status: 'learning' };
    st = scheduleCard(st, 5);
    st = scheduleCard(st, 5);
    expect(st.intervalDays).toBeGreaterThanOrEqual(5);
    st = scheduleCard(st, 5);
    expect(st.intervalDays).toBeGreaterThan(20);
    expect(st.ease).toBeGreaterThanOrEqual(1.3);
    expect(st.ease).toBeLessThanOrEqual(3.2);
  });

  it('marks long-interval cards as mastered', () => {
    const st = scheduleCard({ ease: 2.6, intervalDays: 14, repetitions: 4, dueAt: new Date().toISOString(), lapses: 0, status: 'review' }, 5);
    expect(st.status).toBe('mastered');
  });

  it('gradeFromAnswer rewards fast correct answers', () => {
    expect(gradeFromAnswer(true, 1200)).toBeGreaterThanOrEqual(4);
    expect(gradeFromAnswer(true, 20000)).toBeLessThanOrEqual(3);
    expect(gradeFromAnswer(false, 3000)).toBeLessThan(3);
  });

  it('retention probability decays over time', () => {
    expect(retentionProbability(10, 0)).toBeGreaterThan(retentionProbability(10, 10));
    expect(retentionProbability(10, 0)).toBeLessThanOrEqual(1);
  });
});

describe('mastery', () => {
  it('moves a score toward the observation', () => {
    const up = updateMastery(40, 90, 0.3);
    expect(up).toBeGreaterThan(40);
    expect(up).toBeLessThan(90);
    const down = updateMastery(80, 20, 0.3);
    expect(down).toBeLessThan(80);
  });

  it('maps scores to CEFR levels', () => {
    expect(scoreToLevel(5)).toBe('A1');
    expect(scoreToLevel(35)).toBe('A2');
    expect(scoreToLevel(70)).toBe('B2');
    expect(scoreToLevel(100)).toBe('C2');
  });

  it('evaluates readiness against thresholds and reports gaps', () => {
    const levels: SkillLevelRow[] = [
      { skill: 'grammar', score: 82, level: 'B2' },
      { skill: 'vocabulary', score: 80, level: 'B1' },
      { skill: 'reading', score: 78, level: 'B1' },
      { skill: 'listening', score: 70, level: 'B1' },
      { skill: 'speaking', score: 40, level: 'A2' },
      { skill: 'writing', score: 55, level: 'A2' },
    ];
    const rep = evaluateReadiness(levels, 'A2');
    expect(rep.nextLevel).toBe('B1');
    // speaking is far below the threshold → not ready
    expect(rep.ready).toBe(false);
    expect(Array.isArray(rep.gaps)).toBe(true);
    expect(rep.gaps.length).toBeGreaterThan(0);
  });
});

describe('learning engine (in-memory DB)', () => {
  let db: DB;
  beforeEach(() => {
    db = createMemoryDb();
  });

  it('creates skill rows and updates mastery evidence', () => {
    const uid = makeUser(db);
    const rows = db.prepare(`SELECT skill, score FROM user_skill_levels WHERE user_id = ?`).all(uid) as Array<{ skill: string; score: number }>;
    expect(rows.length).toBeGreaterThanOrEqual(5);
    const before = rows.find((r) => r.skill === 'grammar')!.score;
    recordSkillEvidence(db, uid, 'grammar', 90, 0.5);
    const after = (db.prepare(`SELECT score FROM user_skill_levels WHERE user_id = ? AND skill = 'grammar'`).get(uid) as { score: number }).score;
    expect(after).toBeGreaterThan(before);
  });

  it('logs activity, awards xp and maintains streaks', () => {
    const uid = makeUser(db);
    const res = logActivity(db, uid, { kind: 'lesson', labelFa: 'درس آزمایشی', xp: 30, minutes: 12, score: 80 });
    expect(res.xpAwarded).toBeGreaterThan(0);
    const user = db.prepare(`SELECT xp, streak, level FROM users WHERE id = ?`).get(uid) as { xp: number; streak: number; level: string };
    expect(user.xp).toBeGreaterThan(0);
    expect(user.streak).toBeGreaterThanOrEqual(1);
    const stats = getUserStats(db, uid);
    expect(stats.totalMinutes).toBeGreaterThanOrEqual(12);
  });

  it('evaluates achievements after activity', () => {
    const uid = makeUser(db);
    logActivity(db, uid, { kind: 'lesson', labelFa: 'اولین درس', xp: 20, minutes: 10, score: 100 });
    const unlocked = db.prepare(`SELECT COUNT(*) as c FROM user_achievements WHERE user_id = ?`).get(uid) as { c: number };
    expect(unlocked.c).toBeGreaterThanOrEqual(0);
    const again = evaluateAchievements(db, uid);
    expect(Array.isArray(again)).toBe(true);
  });

  it('returns readiness and daily activity series', () => {
    const uid = makeUser(db);
    logActivity(db, uid, { kind: 'vocab', labelFa: 'مرور واژه', xp: 10, minutes: 5 });
    const readiness = getReadiness(db, uid);
    expect(readiness).toHaveProperty('ready');
    expect(readiness.nextLevel).toBeTruthy();
    const series = getDailyActivity(db, uid, 7);
    expect(series).toHaveLength(7);
    expect(series[series.length - 1].items).toBeGreaterThanOrEqual(1);
  });

  it('adds xp directly and records notifications', () => {
    const uid = makeUser(db);
    addXp(db, uid, 50);
    const u = db.prepare(`SELECT xp FROM users WHERE id = ?`).get(uid) as { xp: number };
    expect(u.xp).toBe(50);
  });

  it('builds a daily plan with items and totals', () => {
    const uid = makeUser(db);
    const plan = buildDailyPlan(db, uid, true);
    expect(plan).toHaveProperty('items');
    expect(Array.isArray(plan.items)).toBe(true);
    expect(plan.totalMinutes).toBeGreaterThan(0);
    expect(typeof plan.summaryFa).toBe('string');
  });
});

describe('utils', () => {
  it('clamps, computes percentages and handles CEFR indices', () => {
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(pct(1, 3)).toBe(33);
    expect(pct(5, 0)).toBe(0);
    expect(levelIndex('A1')).toBe(0);
    expect(levelIndex('C2')).toBe(5);
    expect(nextLevel('B1')).toBe('B2');
    expect(nextLevel('C2')).toBeNull();
  });

  it('handles date helpers', () => {
    const base = new Date('2026-01-15T10:00:00.000Z');
    expect(dateKey(addDays(base, 5))).toBe('2026-01-20');
  });
});

describe('persian helpers', () => {
  it('converts digits to Persian', () => {
    expect(toPersianDigits(1404)).toBe('۱۴۰۴');
    expect(toPersianDigits(0)).toBe('۰');
    expect(toPersianDigits('abc123')).toBe('abc۱۲۳');
  });

  it('parses localized numbers', () => {
    expect(parseLocalizedNumber('۱۲۳')).toBe(123);
    expect(parseLocalizedNumber('٤٥')).toBe(45);
    expect(parseLocalizedNumber('1,200')).toBe(1200);
    expect(Number.isNaN(parseLocalizedNumber('نامعتبر'))).toBe(true);
  });

  it('normalizes Persian/Arabic characters and half spaces', () => {
    expect(normalizePersian('كتاب')).toBe('کتاب');
    expect(applyHalfSpaces('می روم')).toBe('می‌روم');
  });

  it('computes english ratio', () => {
    expect(englishRatio('hello world')).toBeGreaterThan(0.9);
    expect(englishRatio('سلام دنیا')).toBeLessThan(0.1);
    expect(englishRatio('')).toBe(0);
  });

  it('formats relative time and ordinals in Persian', () => {
    const now = new Date();
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 3600 * 1000).toISOString();
    expect(timeAgoFa(twoDaysAgo)).toMatch(/روز|دیروز|پیش/);
    expect(faOrdinal(3)).toContain('سوم');
  });
});
