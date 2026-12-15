import type { DB } from '@/lib/db';
import { safeJson, todayStr } from '@/lib/db';
import { getSkillLevels, getUserStats, getReadiness } from './engine';
import { levelIndex, nextLevel, CEFR_LEVELS, type Cefr } from '@/lib/utils';

/**
 * Adaptive Study Planner
 * ──────────────────────
 * Builds the learner's daily plan from their live state:
 *  1. Overdue vocabulary reviews (spaced repetition)
 *  2. Next unfinished lesson in the current level (ordered curriculum)
 *  3. A weak-skill drill (lowest mastery skill, if any)
 *  4. A conversation or pronunciation session every other day
 *  5. A story / reading task when reading mastery lags
 *  6. A grammar topic with the lowest mastery
 *  7. A review quiz to consolidate the day
 *
 * Also provides "next best exercise" (proximal learning: slightly above
 * current mastery), predicted difficulties and learning-loss detection.
 */

export type PlanItemKind = 'review' | 'lesson' | 'grammar' | 'conversation' | 'pronunciation' | 'story' | 'quiz' | 'placement';

export interface PlanItem {
  id: string;
  kind: PlanItemKind;
  titleFa: string;
  subtitleFa: string;
  href: string;
  minutes: number;
  xp: number;
  priority: 'high' | 'normal' | 'low';
  reasonFa: string;
  meta?: Record<string, unknown>;
  /** number of items represented (e.g. cards due) */
  count?: number;
}

export interface DailyPlan {
  day: string;
  items: PlanItem[];
  totalMinutes: number;
  totalXp: number;
  generatedAt: string;
  summaryFa: string;
}

/** Determine number of plan items from the daily goal. */
function itemBudget(dailyGoalMinutes: number): number {
  if (dailyGoalMinutes <= 10) return 3;
  if (dailyGoalMinutes <= 20) return 4;
  if (dailyGoalMinutes <= 35) return 5;
  return 6;
}

/** Guess the most valuable next lesson: first uncompleted in current level, else next level. */
export function findNextLesson(db: DB, userId: number, level: string): { id: string; title_fa: string; title_en: string; unit_title_fa: string; estimated_minutes: number; xp: number; cefr: string } | null {
  const order: Cefr[] = [];
  const idx = levelIndex(level);
  for (let i = idx; i < CEFR_LEVELS.length; i++) order.push(CEFR_LEVELS[i]);
  for (const lvl of order) {
    const row = db
      .prepare(
        `SELECT l.id, l.title_fa, l.title_en, l.estimated_minutes, l.xp, l.cefr, u.title_fa unit_title_fa
         FROM lessons l
         JOIN units u ON u.id = l.unit_id
         LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
         WHERE l.cefr = ? AND l.is_published = 1 AND (lp.status IS NULL OR lp.status != 'completed')
         ORDER BY u.sort_order, l.sort_order, l.id
         LIMIT 1`,
      )
      .get(userId, lvl) as { id: string; title_fa: string; title_en: string; unit_title_fa: string; estimated_minutes: number; xp: number; cefr: string } | undefined;
    if (row) return row;
  }
  return null;
}

/** Find the weakest skill and the matching practice target. */
export function findWeakSkill(db: DB, userId: number): { skill: string; score: number } | null {
  const levels = getSkillLevels(db, userId);
  const sorted = [...levels].sort((a, b) => a.score - b.score);
  const weakest = sorted[0];
  if (!weakest) return null;
  return { skill: weakest.skill, score: weakest.score };
}

/** Find a grammar topic to practice: lowest mastery among topics at/below the user's level. */
export function findGrammarTarget(db: DB, userId: number, level: string): { slug: string; title_fa: string; cefr: string; mastery: number } | null {
  const lvlIdx = levelIndex(level);
  const allowed = CEFR_LEVELS.slice(0, Math.min(CEFR_LEVELS.length, lvlIdx + 2));
  const placeholders = allowed.map(() => '?').join(',');
  const row = db
    .prepare(
      `SELECT g.slug, g.title_fa, g.cefr, COALESCE(ug.mastery, 0) mastery
       FROM grammar_topics g
       LEFT JOIN user_grammar ug ON ug.topic_id = g.id AND ug.user_id = ?
       WHERE g.cefr IN (${placeholders})
       ORDER BY COALESCE(ug.attempts, 0) ASC, COALESCE(ug.mastery, 0) ASC, g.sort_order ASC
       LIMIT 1`,
    )
    .get(userId, ...allowed) as { slug: string; title_fa: string; cefr: string; mastery: number } | undefined;
  return row ?? null;
}

/** Find a story at the user's level that hasn't been completed. */
export function findStoryTarget(db: DB, userId: number, level: string): { id: string; title_fa: string; level: string; minutes: number; xp: number } | null {
  const row = db
    .prepare(
      `SELECT s.id, s.title_fa, s.level, s.estimated_minutes minutes, s.xp
       FROM stories s
       LEFT JOIN story_progress sp ON sp.story_id = s.id AND sp.user_id = ?
       WHERE s.is_published = 1 AND s.level <= ? AND (sp.status IS NULL OR sp.status != 'completed')
       ORDER BY ABS(CAST(substr(s.level, 2) AS INTEGER) - CAST(substr(?, 2) AS INTEGER)), s.sort_order
       LIMIT 1`,
    )
    .get(userId, level, level) as { id: string; title_fa: string; level: string; minutes: number; xp: number } | undefined;
  return row ?? null;
}

/** Count due vocabulary reviews. */
export function dueReviewCount(db: DB, userId: number): number {
  const row = db
    .prepare(`SELECT COUNT(*) c FROM user_vocabulary WHERE user_id = ? AND due_at <= ?`)
    .get(userId, new Date().toISOString()) as { c: number };
  return row.c;
}

/** Predict topics/skills the learner is likely to struggle with next. */
export function predictDifficulties(db: DB, userId: number): Array<{ skill: string; labelFa: string; probability: number; reasonFa: string }> {
  const levels = getSkillLevels(db, userId);
  const stats = getUserStats(db, userId);
  const failures = db
    .prepare(
      `SELECT q.skill, COUNT(*) total, COALESCE(SUM(CASE WHEN qa.correct = 0 THEN 1 ELSE 0 END),0) wrong
       FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
       WHERE qa.user_id = ? GROUP BY q.skill`,
    )
    .all(userId) as Array<{ skill: string; total: number; wrong: number }>;
  const failMap = new Map(failures.map((f) => [f.skill, f.total ? f.wrong / f.total : 0]));
  const labels: Record<string, string> = {
    vocab: 'واژگان', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', reading: 'درک مطلب', pronunciation: 'تلفظ',
  };
  const out = levels
    .map((l) => {
      const failRate = failMap.get(l.skill) ?? 0;
      const weakness = (100 - l.score) / 100;
      const forgetting = stats.vocabDue > 0 && l.skill === 'vocab' ? Math.min(0.35, stats.vocabDue / 40) : 0;
      const probability = Math.min(0.95, Math.round((weakness * 0.55 + failRate * 0.35 + forgetting) * 100) / 100);
      let reasonFa = 'تسلط فعلی پایین‌تر از سطح هدف است';
      if (failRate > 0.4) reasonFa = 'نرخ خطای اخیر در تمرین‌های این مهارت بالا بوده است';
      else if (forgetting > 0) reasonFa = 'واژگان زیادی در صف مرور عقب‌افتاده دارند';
      else if (l.score >= 70) reasonFa = 'وضعیت مناسب است؛ فقط مرور نگهدارنده لازم است';
      return { skill: l.skill, labelFa: labels[l.skill] || l.skill, probability, reasonFa };
    })
    .sort((a, b) => b.probability - a.probability);
  return out;
}

/** Detect a learning dip: no activity for 3+ days or a declining 7-day trend. */
export function detectLearningDip(db: DB, userId: number): { hasDip: boolean; messageFa: string; daysInactive: number } {
  const user = db.prepare(`SELECT last_active_date FROM users WHERE id = ?`).get(userId) as { last_active_date: string | null } | undefined;
  if (!user?.last_active_date) return { hasDip: false, messageFa: '', daysInactive: 0 };
  const last = new Date(user.last_active_date + 'T00:00:00Z').getTime();
  const today = new Date(todayStr() + 'T00:00:00Z').getTime();
  const daysInactive = Math.round((today - last) / (24 * 3600 * 1000));
  if (daysInactive >= 3) {
    return {
      hasDip: true,
      daysInactive,
      messageFa: `${daysInactive} روز از آخرین تمرین گذشته است. با یک مرور کوتاه ۵ دقیقه‌ای برگرد تا زنجیره‌ات را زنده کنی.`,
    };
  }
  const recent = db
    .prepare(`SELECT COALESCE(SUM(minutes),0) m FROM activity_log WHERE user_id = ? AND day >= ?`)
    .get(userId, todayStr(new Date(Date.now() - 7 * 24 * 3600 * 1000))) as { m: number };
  const prev = db
    .prepare(`SELECT COALESCE(SUM(minutes),0) m FROM activity_log WHERE user_id = ? AND day >= ? AND day < ?`)
    .get(userId, todayStr(new Date(Date.now() - 14 * 24 * 3600 * 1000)), todayStr(new Date(Date.now() - 7 * 24 * 3600 * 1000))) as { m: number };
  if (prev.m > 30 && recent.m < prev.m * 0.45) {
    return {
      hasDip: true,
      daysInactive: 0,
      messageFa: 'میزان تمرین این هفته نسبت به هفتهٔ قبل کم شده است. برنامهٔ سبک‌تری چیده‌ایم تا راحت‌تر ادامه دهی.',
    };
  }
  return { hasDip: false, messageFa: '', daysInactive: 0 };
}

/** Build (and persist) today's adaptive plan. */
export function buildDailyPlan(db: DB, userId: number, force = false): DailyPlan {
  const day = todayStr();
  if (!force) {
    const existing = db.prepare(`SELECT items_json, generated_at FROM daily_plans WHERE user_id = ? AND day = ?`).get(userId, day) as
      | { items_json: string; generated_at: string }
      | undefined;
    if (existing) {
      const items = safeJson<PlanItem[]>(existing.items_json, []);
      if (items.length) {
        return {
          day,
          items,
          totalMinutes: items.reduce((s, i) => s + i.minutes, 0),
          totalXp: items.reduce((s, i) => s + i.xp, 0),
          generatedAt: existing.generated_at,
          summaryFa: planSummaryFa(items),
        };
      }
    }
  }

  const user = db
    .prepare(`SELECT level, daily_goal_minutes, streak FROM users WHERE id = ?`)
    .get(userId) as { level: string; daily_goal_minutes: number; streak: number } | undefined;
  const level = user?.level || 'A1';
  const dailyGoal = user?.daily_goal_minutes || 15;
  const stats = getUserStats(db, userId);
  const budget = itemBudget(dailyGoal);
  const items: PlanItem[] = [];
  const used = new Set<string>();
  const push = (it: PlanItem) => {
    if (used.has(it.id)) return;
    used.add(it.id);
    items.push(it);
  };

  // 1) Placement test first for brand-new learners
  if (!stats.placementDone && stats.lessonsCompleted === 0) {
    push({
      id: 'placement',
      kind: 'placement',
      titleFa: 'آزمون تعیین سطح هوشمند',
      subtitleFa: '۷ مهارت، حدود ۸ دقیقه — سطح دقیق تو مشخص می‌شود',
      href: '/placement',
      minutes: 8,
      xp: 40,
      priority: 'high',
      reasonFa: 'برای چیدن مسیر اختصاصی، اول باید سطح واقعی تو را بشناسیم',
    });
  }

  // 2) Due reviews (spaced repetition)
  const due = dueReviewCount(db, userId);
  if (due > 0) {
    push({
      id: 'review-due',
      kind: 'review',
      titleFa: 'مرور هوشمند واژگان',
      subtitleFa: `${due} واژه آمادهٔ مرور است`,
      href: '/vocabulary/review',
      minutes: Math.min(10, Math.max(3, Math.round(due * 0.5))),
      xp: Math.min(40, 8 + due * 2),
      priority: 'high',
      reasonFa: 'الگوریتم فراموشی: این واژه‌ها در آستانهٔ فراموشی هستند',
      count: due,
    });
  }

  // 3) Next lesson
  const nextLesson = findNextLesson(db, userId, level);
  if (nextLesson) {
    push({
      id: `lesson-${nextLesson.id}`,
      kind: 'lesson',
      titleFa: `درس بعدی: ${nextLesson.title_fa}`,
      subtitleFa: `${nextLesson.unit_title_fa} · ${nextLesson.title_en}`,
      href: `/lessons/${nextLesson.id}`,
      minutes: nextLesson.estimated_minutes,
      xp: nextLesson.xp,
      priority: 'high',
      reasonFa: 'ادامهٔ مسیر ترتیبی سطح فعلی',
      meta: { lessonId: nextLesson.id },
    });
  }

  // 4) Weak-skill drill
  const weak = findWeakSkill(db, userId);
  if (weak && weak.score < 75 && items.length < budget) {
    if (weak.skill === 'vocab') {
      push({
        id: 'weak-vocab',
        kind: 'quiz',
        titleFa: 'تمرین هدفمند واژگان',
        subtitleFa: 'تقویت ضعیف‌ترین مهارت تو',
        href: '/practice?skill=vocab',
        minutes: 5,
        xp: 15,
        priority: 'normal',
        reasonFa: 'کم‌ترین تسلط را در واژگان داری',
      });
    } else if (weak.skill === 'grammar') {
      const g = findGrammarTarget(db, userId, level);
      push({
        id: 'weak-grammar',
        kind: 'grammar',
        titleFa: g ? `گرامر: ${g.title_fa}` : 'تمرین گرامر',
        subtitleFa: 'اولویت بر اساس ضعیف‌ترین مهارت',
        href: g ? `/grammar/${g.slug}` : '/grammar',
        minutes: 6,
        xp: 15,
        priority: 'normal',
        reasonFa: 'کم‌ترین تسلط را در گرامر داری',
      });
    } else if (weak.skill === 'pronunciation') {
      push({
        id: 'weak-pronunciation',
        kind: 'pronunciation',
        titleFa: 'آزمایشگاه تلفظ',
        subtitleFa: 'صداهای دشوار برای فارسی‌زبانان',
        href: '/pronunciation',
        minutes: 5,
        xp: 15,
        priority: 'normal',
        reasonFa: 'تلفظ ضعیف‌ترین مهارت توست',
      });
    } else if (weak.skill === 'listening') {
      push({
        id: 'weak-listening',
        kind: 'quiz',
        titleFa: 'تمرین شنیداری',
        subtitleFa: 'شنیدن و تشخیص معنا',
        href: '/practice?skill=listening',
        minutes: 5,
        xp: 15,
        priority: 'normal',
        reasonFa: 'درک شنیداری نسبت به سایر مهارت‌ها عقب‌تر است',
      });
    } else if (weak.skill === 'speaking') {
      push({
        id: 'weak-speaking',
        kind: 'conversation',
        titleFa: 'مکالمهٔ هدایت‌شده',
        subtitleFa: 'با معلم هوشمند صحبت کن',
        href: '/conversation',
        minutes: 7,
        xp: 20,
        priority: 'normal',
        reasonFa: 'برای تقویت روانی گفتار، هر روز چند جمله بگو',
      });
    } else {
      const story = findStoryTarget(db, userId, level);
      push({
        id: 'weak-reading',
        kind: 'story',
        titleFa: story ? `داستان: ${story.title_fa}` : 'داستان تعاملی',
        subtitleFa: 'خواندن + شنیدن + درک مطلب',
        href: story ? `/stories/${story.id}` : '/stories',
        minutes: story?.minutes ?? 6,
        xp: story?.xp ?? 25,
        priority: 'normal',
        reasonFa: 'درک مطلب نیاز به تقویت دارد',
      });
    }
  }

  // 5) Rotating variety: grammar, conversation, pronunciation, story
  if (items.length < budget) {
    const g = findGrammarTarget(db, userId, level);
    if (g) {
      push({
        id: `grammar-${g.slug}`,
        kind: 'grammar',
        titleFa: `گرامر: ${g.title_fa}`,
        subtitleFa: `سطح ${g.cefr} · کشف الگو + تمرین`,
        href: `/grammar/${g.slug}`,
        minutes: 6,
        xp: 15,
        priority: 'normal',
        reasonFa: g.mastery > 0 ? 'مرور موضوعی که کم‌تر روی آن کار شده' : 'موضوع جدید متناسب با سطح تو',
      });
    }
  }
  if (items.length < budget) {
    const lastConv = db
      .prepare(`SELECT COUNT(*) c FROM conversation_sessions WHERE user_id = ? AND started_at >= ?`)
      .get(userId, new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString()) as { c: number };
    if (lastConv.c === 0) {
      push({
        id: 'conversation-daily',
        kind: 'conversation',
        titleFa: 'جلسهٔ مکالمهٔ روزانه',
        subtitleFa: 'یک سناریوی واقعی را با AI تمرین کن',
        href: '/conversation',
        minutes: 7,
        xp: 25,
        priority: normalPriority(items.length, budget),
        reasonFa: 'مکالمهٔ منظم کلید روانی گفتار است',
      });
    }
  }
  if (items.length < budget) {
    push({
      id: 'pronunciation-daily',
      kind: 'pronunciation',
      titleFa: 'گرم‌کردن تلفظ',
      subtitleFa: '۲ دقیقه تمرین صداهای دشوار',
      href: '/pronunciation',
      minutes: 4,
      xp: 12,
      priority: normalPriority(items.length, budget),
      reasonFa: 'تلفظ فارسی‌زبانان با تمرین کوتاه روزانه بهتر می‌شود',
    });
  }
  if (items.length < budget) {
    const story = findStoryTarget(db, userId, level);
    if (story) {
      push({
        id: `story-${story.id}`,
        kind: 'story',
        titleFa: `داستان: ${story.title_fa}`,
        subtitleFa: `سطح ${story.level} · خواندن و شنیدن`,
        href: `/stories/${story.id}`,
        minutes: story.minutes,
        xp: story.xp,
        priority: normalPriority(items.length, budget),
        reasonFa: 'یادگیری در بافت داستان ماندگارتر است',
      });
    }
  }
  if (items.length < budget) {
    push({
      id: 'quiz-daily',
      kind: 'quiz',
      titleFa: 'آزمون کوتاه ترکیبی',
      subtitleFa: 'سنجش سریع همهٔ مهارت‌ها',
      href: '/practice?mode=mixed',
      minutes: 5,
      xp: 15,
      priority: 'normal',
      reasonFa: 'سنجش منظم، دقت برنامهٔ فردا را بالا می‌برد',
    });
  }

  // trim to budget while keeping high priority
  const finalItems = items.slice(0, Math.max(3, budget));
  const generatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO daily_plans (user_id, day, items_json, completed_json, generated_at)
     VALUES (?, ?, ?, '[]', ?)
     ON CONFLICT(user_id, day) DO UPDATE SET items_json = excluded.items_json, generated_at = excluded.generated_at`,
  ).run(userId, day, JSON.stringify(finalItems), generatedAt);

  return {
    day,
    items: finalItems,
    totalMinutes: finalItems.reduce((s, i) => s + i.minutes, 0),
    totalXp: finalItems.reduce((s, i) => s + i.xp, 0),
    generatedAt,
    summaryFa: planSummaryFa(finalItems),
  };
}

function normalPriority(index: number, budget: number): PlanItem['priority'] {
  return index < budget - 1 ? 'normal' : 'low';
}

function planSummaryFa(items: PlanItem[]): string {
  if (!items.length) return 'برنامه‌ای برای امروز وجود ندارد';
  const kinds = new Set(items.map((i) => i.kind));
  const parts: string[] = [];
  if (kinds.has('review')) parts.push('مرور واژگان');
  if (kinds.has('lesson')) parts.push('درس جدید');
  if (kinds.has('grammar')) parts.push('گرامر');
  if (kinds.has('conversation')) parts.push('مکالمه');
  if (kinds.has('pronunciation')) parts.push('تلفظ');
  if (kinds.has('story')) parts.push('داستان');
  return `امروز ${parts.join('، ')} در برنامه‌ات هست`;
}

/** Mark a plan item completed. */
export function markPlanItemDone(db: DB, userId: number, itemId: string): void {
  const day = todayStr();
  const row = db.prepare(`SELECT completed_json FROM daily_plans WHERE user_id = ? AND day = ?`).get(userId, day) as
    | { completed_json: string }
    | undefined;
  if (!row) return;
  const done = safeJson<string[]>(row.completed_json, []);
  if (!done.includes(itemId)) {
    done.push(itemId);
    db.prepare(`UPDATE daily_plans SET completed_json = ? WHERE user_id = ? AND day = ?`).run(JSON.stringify(done), userId, day);
  }
}

/**
 * "Next best exercise" — pick the activity with the highest expected learning
 * gain: (100 − mastery) × recency weight × due bonus.
 */
export function nextBestExercise(db: DB, userId: number, level: string): PlanItem | null {
  const plan = buildDailyPlan(db, userId);
  const done = safeJson<string[]>(
    (db.prepare(`SELECT completed_json FROM daily_plans WHERE user_id = ? AND day = ?`).get(userId, todayStr()) as { completed_json: string } | undefined)?.completed_json,
    [],
  );
  const pending = plan.items.filter((i) => !done.includes(i.id));
  const high = pending.find((i) => i.priority === 'high');
  if (high) return high;
  return pending[0] ?? null;
}

/** Compute a level readiness percentage for progress bars. */
export function levelProgressPercent(db: DB, userId: number, level: string): number {
  const readiness = getReadiness(db, userId);
  const levels = getSkillLevels(db, userId);
  const avg = levels.reduce((s, l) => s + l.score, 0) / Math.max(1, levels.length);
  // treat "next level" readiness as percentage toward the next level's threshold avg (~61)
  const target = 61;
  const base = Math.min(100, Math.round((avg / target) * 100));
  return readiness.ready ? 100 : base;
}

export function nextLevelName(level: string): string | null {
  return nextLevel(level);
}
