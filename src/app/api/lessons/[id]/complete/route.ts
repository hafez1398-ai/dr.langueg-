import { getDb, todayStr } from '@/lib/db';
import { withAuth, ok, fail, readJson } from '@/lib/api';
import { logActivity, recordSkillEvidence, addNotification } from '@/lib/learning/engine';
import { markPlanItemDone, findNextLesson } from '@/lib/learning/planner';
import { getLessonSeed } from '@/content/curriculum';
import { clamp } from '@/lib/utils';

export const runtime = 'nodejs';

interface SectionResult {
  kind: string;
  correct?: boolean;
  score?: number; // 0..100 for partial (speaking)
}

interface Body {
  results?: SectionResult[];
  timeSpentSec?: number;
}

export const POST = withAuth<{ id: string }>(async ({ user, params, req }) => {
  const db = getDb();
  const lesson = db.prepare(`SELECT l.*, u.title_fa unit_title_fa FROM lessons l JOIN units u ON u.id = l.unit_id WHERE l.id = ?`).get(params.id) as
    | { id: string; title_fa: string; xp: number; estimated_minutes: number; cefr: string }
    | undefined;
  if (!lesson) return fail('درس پیدا نشد.', 404);

  const body = await readJson<Body>(req);
  const results = Array.isArray(body.results) ? body.results.slice(0, 200) : [];

  // Compute score: average of all graded results (speak uses partial score)
  let total = 0;
  let count = 0;
  const byKind: Record<string, { sum: number; n: number }> = {};
  let speakSum = 0;
  let speakCount = 0;
  let listeningSum = 0;
  let listeningCount = 0;
  let vocabSum = 0;
  let vocabCount = 0;
  let grammarSum = 0;
  let grammarCount = 0;

  for (const r of results) {
    let val = 0;
    if (typeof r.score === 'number') val = clamp(r.score, 0, 100);
    else val = r.correct ? 100 : 0;
    total += val;
    count += 1;
    byKind[r.kind] = { sum: (byKind[r.kind]?.sum || 0) + val, n: (byKind[r.kind]?.n || 0) + 1 };
    if (r.kind === 'speak') { speakSum += val; speakCount += 1; }
    if (r.kind === 'listen_choose') { listeningSum += val; listeningCount += 1; }
    if (r.kind === 'image_choose' || r.kind === 'vocab_card' || r.kind === 'fill_blank') { vocabSum += val; vocabCount += 1; }
    if (r.kind === 'grammar_note' || r.kind === 'fill_blank') { grammarSum += val; grammarCount += 1; }
  }
  // Only graded sections count as evidence. A lesson with zero graded answers
  // must never look like a perfect score (that used to inflate mastery for free).
  const score = count ? Math.round(total / count) : 0;

  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT status, score, attempts FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(user.id, params.id) as
    | { status: string; score: number; attempts: number }
    | undefined;
  const firstCompletion = !existing || existing.status !== 'completed';
  const bestScore = Math.max(existing?.score || 0, score);
  const timeSpent = clamp(Math.round(body.timeSpentSec || lesson.estimated_minutes * 60), 10, 3 * 3600);

  db.prepare(
    `INSERT INTO lesson_progress (user_id, lesson_id, status, progress, score, attempts, time_spent_sec, completed_at, updated_at)
     VALUES (?, ?, 'completed', 1, ?, 1, ?, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET
       status = 'completed', progress = 1, score = MAX(lesson_progress.score, excluded.score), attempts = lesson_progress.attempts + 1,
       time_spent_sec = time_spent_sec + excluded.time_spent_sec, completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
  ).run(user.id, params.id, score, timeSpent, now, now);

  // Skill evidence
  if (vocabCount) recordSkillEvidence(db, user.id, 'vocab', vocabSum / vocabCount, 0.2);
  if (listeningCount) recordSkillEvidence(db, user.id, 'listening', listeningSum / listeningCount, 0.2);
  if (speakCount) recordSkillEvidence(db, user.id, 'speaking', speakSum / speakCount, 0.25);
  if (grammarCount) recordSkillEvidence(db, user.id, 'grammar', grammarSum / grammarCount, 0.15);
  if (score > 0) recordSkillEvidence(db, user.id, 'vocab', clamp(score, 0, 100), 0.05);

  // Add lesson vocabulary to the spaced-repetition queue
  const seed = getLessonSeed(params.id);
  let vocabAdded = 0;
  if (seed) {
    const findWord = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?)`);
    const ins = db.prepare(
      `INSERT OR IGNORE INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at, created_at) VALUES (?, ?, 'learning', 2.5, 0, 0, 0, ?, ?)`,
    );
    for (const w of seed.vocab) {
      const row = findWord.get(w) as { id: number } | undefined;
      if (!row) continue;
      const r = ins.run(user.id, row.id, now, now);
      if (r.changes > 0) vocabAdded += 1;
    }
  }

  // XP & activity
  const baseXp = lesson.xp || 20;
  const bonus = firstCompletion ? Math.round(baseXp * 0.5) + (score >= 85 ? 10 : 0) : Math.round(baseXp * 0.25);
  const minutes = Math.max(1, Math.round(timeSpent / 60));
  const activity = logActivity(db, user.id, {
    kind: 'lesson',
    refId: params.id,
    labelFa: `درس «${lesson.title_fa}»`,
    xp: baseXp + bonus,
    minutes,
    score,
  });

  markPlanItemDone(db, user.id, `lesson-${params.id}`);

  // Next lesson hint (same course, next order)
  const nextRow = db
    .prepare(
      `SELECT l.id, l.title_fa FROM lessons l
       LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
       WHERE l.course_id = (SELECT course_id FROM lessons WHERE id = ?) AND l.sort_order > (SELECT sort_order FROM lessons WHERE id = ?)
         AND (l.unit_id = (SELECT unit_id FROM lessons WHERE id = ?) OR 1=1) AND l.is_published = 1
       ORDER BY l.unit_id = (SELECT unit_id FROM lessons WHERE id = ?) DESC, l.sort_order, l.id
       LIMIT 1`,
    )
    .get(user.id, params.id, params.id, params.id, params.id) as { id: string; title_fa: string } | undefined;

  return ok({
    lessonId: params.id,
    score,
    bestScore,
    firstCompletion,
    xpAwarded: activity.xpAwarded + (bonus > 0 && firstCompletion ? 0 : 0),
    totalXp: activity.totalXp,
    streak: activity.streak,
    longestStreak: activity.longestStreak,
    leveledUp: activity.leveledUp,
    levelDown: activity.levelDown,
    level: activity.level,
    newAchievements: activity.newAchievements,
    vocabAdded,
    nextLesson: nextRow ?? (() => { const n = findNextLesson(db, user.id, lesson.cefr); return n ? { id: n.id, title_fa: n.title_fa } : null; })(),
    day: todayStr(),
  });
});
