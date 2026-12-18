import { describe, it, expect, beforeEach } from 'vitest';
import type { DB } from '@/lib/db';
import { createMemoryDb } from '@/lib/db';
import { ensureSkillRows } from '@/lib/learning/engine';
import { seedContent } from '@/lib/db/seed';
import { getFeatures, getLimits, getSiteSettings, saveSetting, getEntitlements, normalizePlan, isPlanExpired, isMaintenanceOn } from '@/lib/settings';

function makeUser(db: DB, plan = 'free', expires: string | null = null): number {
  const info = db.prepare(`INSERT INTO users (email, password_hash, name, role, plan, plan_expires_at) VALUES (?, 'x', 'تست', 'student', ?, ?)`).run(
    `${Math.random().toString(36).slice(2)}@test.local`, plan, expires,
  );
  const id = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO profiles (user_id) VALUES (?)`).run(id);
  ensureSkillRows(db, id);
  return id;
}

describe('settings helpers', () => {
  it('applies defaults and clamps limits to sane ranges', () => {
    const db = createMemoryDb();
    expect(getLimits(db).tutorDailyMessages).toBe(50);
    expect(getLimits(db).registrationOpen).toBe(true);
    saveSetting(db, 'limits', { tutorDailyMessages: 999999, conversationDailySessions: -4 });
    const limits = getLimits(db);
    expect(limits.tutorDailyMessages).toBe(1000);
    expect(limits.conversationDailySessions).toBe(1);
  });

  it('merges settings without wiping unknown keys', () => {
    const db = createMemoryDb();
    db.prepare(`INSERT INTO settings (key, value_json) VALUES ('site', ?)`).run(JSON.stringify({ nameFa: 'قدیمی', announcementFa: 'سلام', customKey: 'keep-me' }));
    saveSetting(db, 'site', { titleFa: 'جدید', announcementFa: '' });
    const site = getSiteSettings(db);
    expect(site.titleFa).toBe('جدید');
    expect(site.announcementFa).toBe('');
    expect(site.nameFa).toBe('قدیمی');
    expect((site as Record<string, unknown>).customKey).toBe('keep-me');
  });

  it('reads feature flags and maintenance mode (with legacy `maintenance` alias)', () => {
    const db = createMemoryDb();
    expect(getFeatures(db).aiTutor).toBe(true);
    saveSetting(db, 'features', { aiTutor: false, stories: false });
    expect(getFeatures(db).aiTutor).toBe(false);
    expect(getFeatures(db).stories).toBe(false);
    expect(getFeatures(db).conversationLab).toBe(true);
    saveSetting(db, 'site', { maintenance: true });
    expect(isMaintenanceOn(db)).toBe(true);
    saveSetting(db, 'site', { maintenanceMode: false });
    expect(isMaintenanceOn(db)).toBe(false);
  });

  it('computes plan entitlements and expires paid plans', () => {
    const db = createMemoryDb();
    const free = getEntitlements(db, { plan: 'free' });
    const pro = getEntitlements(db, { plan: 'pro' });
    const premium = getEntitlements(db, { plan: 'premium' });
    expect(pro.tutorDailyMessages).toBeGreaterThan(free.tutorDailyMessages);
    expect(premium.tutorDailyMessages).toBeGreaterThan(pro.tutorDailyMessages);
    expect(free.conversationDailySessions).toBe(10);

    const future = new Date(Date.now() + 86400000).toISOString();
    const past = new Date(Date.now() - 86400000).toISOString();
    expect(getEntitlements(db, { plan: 'pro', plan_expires_at: future }).tutorDailyMessages).toBe(pro.tutorDailyMessages);
    expect(isPlanExpired({ plan: 'pro', plan_expires_at: past })).toBe(true);
    // Expired paid plan falls back to the free tier quota.
    expect(getEntitlements(db, { plan: 'pro', plan_expires_at: past }).tutorDailyMessages).toBe(free.tutorDailyMessages);
    expect(normalizePlan('weird')).toBe('free');
  });
});

describe('seed safety (db:seed must not destroy live learner data)', () => {
  let db: DB;
  let userId: number;
  beforeEach(() => {
    db = createMemoryDb();
    // mini schema-compatible fixtures are not needed: seedContent inserts its own
    // courses/units/lessons; we add a learner and progress tied to its ids.
  });

  it('re-running seedContent keeps lesson_progress, story_progress and achievements intact', () => {
    seedContent(db);
    userId = makeUser(db);
    const lessonId = (db.prepare(`SELECT id FROM lessons ORDER BY id LIMIT 1`).get() as { id: string }).id;
    db.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, status, progress, score, attempts, time_spent_sec, completed_at) VALUES (?, ?, 'completed', 1, 88, 2, 300, ?)`).run(
      userId, lessonId, new Date().toISOString(),
    );
    // FK: pick a real achievement id and a real story id
    const achId = (db.prepare(`SELECT id FROM achievements ORDER BY id LIMIT 1`).get() as { id: string }).id;
    db.prepare(`INSERT INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)`).run(userId, achId, new Date().toISOString());
    const storyId = (db.prepare(`SELECT id FROM stories ORDER BY id LIMIT 1`).get() as { id: string }).id;
    db.prepare(`INSERT INTO story_progress (user_id, story_id, status, progress, quiz_score, completed_at) VALUES (?, ?, 'completed', 1, 90, ?)`).run(userId, storyId, new Date().toISOString());

    seedContent(db); // re-seed on a live DB

    const lp = db.prepare(`SELECT status, score, attempts FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(userId, lessonId) as { status: string; score: number; attempts: number } | undefined;
    expect(lp?.status).toBe('completed');
    expect(lp?.score).toBe(88);
    expect(lp?.attempts).toBe(2);
    const ua = db.prepare(`SELECT COUNT(*) c FROM user_achievements WHERE user_id = ?`).get(userId) as { c: number };
    expect(ua.c).toBe(1);
    const sp = db.prepare(`SELECT status, quiz_score FROM story_progress WHERE user_id = ? AND story_id = ?`).get(userId, storyId) as { status: string; quiz_score: number } | undefined;
    expect(sp?.status).toBe('completed');
    expect(sp?.quiz_score).toBe(90);
  });

  it('admin-edited / admin-created content with is_custom = 1 survives re-seed', () => {
    seedContent(db);
    const lessonId = (db.prepare(`SELECT id FROM lessons ORDER BY id LIMIT 1`).get() as { id: string }).id;
    // Simulate an admin editing a lesson + replacing its sections, and adding a course vocabulary word.
    db.prepare(`UPDATE lessons SET title_fa = 'عنوان ویرایش‌شدهٔ مدیر', is_custom = 1 WHERE id = ?`).run(lessonId);
    db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`).run(lessonId);
    db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json) VALUES (?, 0, 'info', ?)`).run(lessonId, JSON.stringify({ titleFa: 'سفارشی', bodyFa: 'متن مدیر' }));

    const word = (db.prepare(`SELECT word FROM vocabulary ORDER BY id LIMIT 1`).get() as { word: string }).word;
    db.prepare(`UPDATE vocabulary SET meaning_fa = 'معنی ویرایش‌شدهٔ مدیر', is_custom = 1 WHERE word = ?`).run(word);

    seedContent(db);

    const lesson = db.prepare(`SELECT title_fa FROM lessons WHERE id = ?`).get(lessonId) as { title_fa: string };
    expect(lesson.title_fa).toBe('عنوان ویرایش‌شدهٔ مدیر');
    const sections = db.prepare(`SELECT COUNT(*) c FROM lesson_sections WHERE lesson_id = ?`).get(lessonId) as { c: number };
    expect(sections.c).toBe(1); // the admin's single custom section, not the seed's rebuilt ones
    const vocab = db.prepare(`SELECT meaning_fa FROM vocabulary WHERE word = ?`).get(word) as { meaning_fa: string };
    expect(vocab.meaning_fa).toBe('معنی ویرایش‌شدهٔ مدیر');

    // Non-custom content is still refreshed by seed (idempotency check)
    const totalLessons = (db.prepare(`SELECT COUNT(*) c FROM lessons`).get() as { c: number }).c;
    expect(totalLessons).toBeGreaterThan(5);
  });
});
