import bcrypt from 'bcryptjs';
import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { validatePassword } from '@/lib/auth';

export const runtime = 'nodejs';

/** GET /api/admin/users/[id] → full learner detail (progress, skills, attempts, plan, classes) */
export const GET = withAuth<{ id: string }>(
  async ({ params }) => {
    const db = getDb();
    const id = Number(params.id);
    if (!id) return fail('شناسهٔ کاربر نامعتبر است.');
    const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    if (!u) return fail('کاربر پیدا نشد.', 404);
    const profile = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(id) as Record<string, unknown> | undefined;
    const skills = db.prepare(`SELECT skill, score, level, updated_at FROM user_skill_levels WHERE user_id = ?`).all(id) as Array<Record<string, unknown>>;
    const lessons = db.prepare(
      `SELECT lp.lesson_id, lp.status, lp.progress, lp.score, lp.attempts, lp.time_spent_sec, lp.completed_at, l.title_fa
       FROM lesson_progress lp LEFT JOIN lessons l ON l.id = lp.lesson_id WHERE lp.user_id = ? ORDER BY lp.updated_at DESC LIMIT 40`,
    ).all(id) as Array<Record<string, unknown>>;
    const lessonStats = db.prepare(
      `SELECT COUNT(*) total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) completed, COALESCE(AVG(score), 0) avg_score
       FROM lesson_progress WHERE user_id = ?`,
    ).get(id) as { total: number; completed: number | null; avg_score: number };
    const attemptRows = db.prepare(
      `SELECT la.id, la.lesson_id, la.score, la.grade_json, la.result_json, la.created_at, la.completed_at, l.title_fa
       FROM lesson_attempts la LEFT JOIN lessons l ON l.id = la.lesson_id WHERE la.user_id = ? ORDER BY la.created_at DESC LIMIT 15`,
    ).all(id) as Array<Record<string, unknown>>;
    const attempts = attemptRows.map((a) => {
      const grade = safeJson<{ answered?: number; totalGraded?: number; results?: Array<{ correct?: boolean }> } | null>(String(a.grade_json || 'null'), null);
      const correctCount = grade && Array.isArray(grade.results) ? grade.results.filter((r) => r && r.correct).length : 0;
      return {
        id: a.id, lessonId: a.lesson_id, titleFa: a.title_fa, score: Number(a.score || 0),
        correctCount, totalGraded: Number(grade?.totalGraded ?? 0), answered: Number(grade?.answered ?? 0),
        status: a.completed_at ? 'completed' : 'open', startedAt: a.created_at, completedAt: a.completed_at,
      };
    });
    const vocabStats = db.prepare(
      `SELECT COUNT(*) total, SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END) mastered,
              SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) review_count,
              SUM(CASE WHEN status = 'learning' THEN 1 ELSE 0 END) learning_count
       FROM user_vocabulary WHERE user_id = ?`,
    ).get(id) as { total: number; mastered: number | null; review_count: number | null; learning_count: number | null };
    const storyStats = db.prepare(`SELECT COUNT(*) total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) completed, COALESCE(MAX(quiz_score), 0) best_score FROM story_progress WHERE user_id = ?`).get(id) as {
      total: number; completed: number | null; best_score: number;
    };
    const grammar = db.prepare(`SELECT g.title_fa, g.slug, ug.mastery, ug.attempts, ug.correct, ug.status FROM user_grammar ug JOIN grammar_topics g ON g.id = ug.topic_id WHERE ug.user_id = ? ORDER BY ug.mastery DESC LIMIT 12`).all(id) as Array<Record<string, unknown>>;
    const classes = db.prepare(
      `SELECT c.id, c.name, c.level, c.invite_code FROM class_members cm JOIN classes c ON c.id = cm.class_id WHERE cm.user_id = ?`,
    ).all(id) as Array<Record<string, unknown>>;
    const activity = db.prepare(`SELECT kind, label_fa, xp, minutes, score, day, created_at FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`).all(id) as Array<Record<string, unknown>>;
    const notifications = db.prepare(`SELECT id, title_fa, body_fa, kind, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`).all(id) as Array<Record<string, unknown>>;

    return ok({
      user: {
        id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, level: u.level, placementLevel: u.placement_level,
        plan: u.plan, planExpiresAt: u.plan_expires_at, xp: u.xp, streak: u.streak, longestStreak: u.longest_streak,
        dailyGoalMinutes: u.daily_goal_minutes, avatarColor: u.avatar_color, createdAt: u.created_at, lastActiveDate: u.last_active_date,
      },
      profile: profile ? { nativeLanguage: profile.native_language, learningGoal: profile.learning_goal, interests: profile.interests, occupation: profile.occupation, weeklyHours: profile.weekly_hours, onboardingCompleted: Boolean(profile.onboarding_completed) } : null,
      skills: skills.map((s) => ({ skill: s.skill, score: s.score, level: s.level, lastEvidenceAt: s.updated_at })),
      stats: {
        lessons: { total: lessonStats.total, completed: lessonStats.completed ?? 0, avgScore: Math.round(lessonStats.avg_score || 0) },
        vocab: { total: vocabStats.total, mastered: vocabStats.mastered ?? 0, review: vocabStats.review_count ?? 0, learning: vocabStats.learning_count ?? 0 },
        stories: { total: storyStats.total, completed: storyStats.completed ?? 0, bestScore: storyStats.best_score ?? 0 },
      },
      lessons: lessons.map((l) => ({ lessonId: l.lesson_id, titleFa: l.title_fa, status: l.status, progress: l.progress, score: l.score, attempts: l.attempts, timeSpentSec: l.time_spent_sec, completedAt: l.completed_at })),
      attempts,
      grammar: grammar.map((g) => ({ titleFa: g.title_fa, slug: g.slug, mastery: g.mastery, attempts: g.attempts, correct: g.correct, status: g.status })),
      classes: classes.map((c) => ({ id: c.id, name: c.name, level: c.level, inviteCode: c.invite_code })),
      activity: activity.map((a) => ({ kind: a.kind, labelFa: a.label_fa, xp: a.xp, minutes: a.minutes, score: a.score, day: a.day, createdAt: a.created_at })),
      notifications: notifications.map((n) => ({ id: n.id, titleFa: n.title_fa, bodyFa: n.body_fa, kind: n.kind, isRead: Boolean(n.is_read), createdAt: n.created_at })),
    });
  },
  { roles: ['admin'] },
);

interface PatchBody {
  name?: string; role?: string; status?: string; plan?: string; level?: string; dailyGoalMinutes?: number;
  planExpiresAt?: string | null;
}

/** PATCH /api/admin/users/[id] → update role / status / plan / level */
export const PATCH = withAuth<{ id: string }>(
  async ({ params, req, user: admin }) => {
    const db = getDb();
    const id = Number(params.id);
    if (!id) return fail('شناسهٔ کاربر نامعتبر است.');
    const target = db.prepare(`SELECT id, role, status, plan FROM users WHERE id = ?`).get(id) as { id: number; role: string; status: string; plan: string } | undefined;
    if (!target) return fail('کاربر پیدا نشد.', 404);
    const body = await readJson<PatchBody>(req);
    if (target.id === admin.id) {
      if (body.status === 'suspended' || (body.role && body.role !== 'admin')) return fail('نمی‌توانید حساب مدیر فعلی را محدود یا تغییر نقش دهید.', 400);
    }
    const updates: string[] = [];
    const values: unknown[] = [];

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length >= 2 && name.length <= 60) { updates.push('name = ?'); values.push(name); }
    }
    if (body.role && ['student', 'teacher', 'admin'].includes(body.role)) { updates.push('role = ?'); values.push(body.role); }
    if (body.status && ['active', 'suspended'].includes(body.status)) { updates.push('status = ?'); values.push(body.status); }
    if (body.plan && ['free', 'pro', 'premium'].includes(body.plan)) {
      updates.push('plan = ?'); values.push(body.plan);
      if (body.plan !== 'free') {
        // Explicit expiry wins; otherwise default to +30 days from now.
        const expires = body.planExpiresAt && !Number.isNaN(Date.parse(body.planExpiresAt))
          ? new Date(body.planExpiresAt).toISOString()
          : new Date(Date.now() + 30 * 86400000).toISOString();
        updates.push('plan_expires_at = ?'); values.push(expires);
      } else {
        updates.push('plan_expires_at = ?'); values.push(null);
      }
    }
    if (body.level && ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(body.level)) { updates.push('level = ?'); values.push(body.level); updates.push('placement_level = ?'); values.push(body.level); }
    if (body.dailyGoalMinutes && [5, 10, 15, 20, 30, 45, 60].includes(Number(body.dailyGoalMinutes))) { updates.push('daily_goal_minutes = ?'); values.push(Number(body.dailyGoalMinutes)); }

    if (!updates.length) return fail('هیچ تغییری ارسال نشده است.');
    updates.push('updated_at = ?'); values.push(new Date().toISOString());
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values, id);
    // A manual level set by the admin is an explicit override/re-measurement:
    // drop any earlier "start from zero" gate so the new level is honoured.
    if (body.level) {
      try {
        const prof = db.prepare(`SELECT settings_json FROM profiles WHERE user_id = ?`).get(id) as { settings_json: string | null } | undefined;
        if (prof) {
          const settings = safeJson<Record<string, unknown>>(String(prof.settings_json || '{}'), {});
          if (settings && typeof settings === 'object' && 'levelReset' in settings) {
            delete settings.levelReset;
            db.prepare(`UPDATE profiles SET settings_json = ?, updated_at = ? WHERE user_id = ?`).run(JSON.stringify(settings), new Date().toISOString(), id);
          }
        }
      } catch {
        /* reset metadata is best-effort here — never block the admin update */
      }
    }
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json) VALUES (?, 'user.update', 'user', ?, ?)`).run(admin.id, String(id), JSON.stringify({ ...body, password: undefined }));

    const updated = db.prepare(`SELECT id, name, email, role, level, plan, plan_expires_at, status, xp, streak, daily_goal_minutes FROM users WHERE id = ?`).get(id);
    return ok({ user: updated, updated: true });
  },
  { roles: ['admin'] },
);

interface ActionBody {
  action?: 'reset-password' | 'notify' | 'revoke-sessions';
  newPassword?: string;
  titleFa?: string;
  bodyFa?: string;
}

/** POST /api/admin/users/[id] → account actions: reset password, notify, revoke sessions */
export const POST = withAuth<{ id: string }>(
  async ({ params, req, user: admin }) => {
    const db = getDb();
    const id = Number(params.id);
    if (!id || !Number.isInteger(id)) return fail('شناسهٔ کاربر نامعتبر است.');
    const target = db.prepare(`SELECT id, name, email, role, status, token_version FROM users WHERE id = ?`).get(id) as
      | { id: number; name: string; email: string; role: string; status: string; token_version: number | null }
      | undefined;
    if (!target) return fail('کاربر پیدا نشد.', 404);

    const body = await readJson<ActionBody>(req);
    const now = new Date().toISOString();

    if (body.action === 'reset-password') {
      const pw = String(body.newPassword || '').trim();
      if (pw.length > 72) return fail('رمز عبور جدید نباید بیش از ۷۲ کاراکتر باشد.', 400);
      const pwErr = validatePassword(pw);
      if (pwErr) return fail(pwErr, 400);
      const hash = bcrypt.hashSync(pw, 10);
      // Bump token_version to invalidate every existing session for this user.
      db.prepare(`UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 0) + 1, updated_at = ? WHERE id = ?`).run(hash, now, id);
      db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, 'user.reset_password', 'user', ?, ?, ?)`).run(
        admin.id, String(id), JSON.stringify({ email: target.email }), now,
      );
      return ok({ reset: true });
    }

    if (body.action === 'notify') {
      const titleFa = String(body.titleFa || '').trim();
      const textFa = String(body.bodyFa || '').trim();
      if (titleFa.length < 2 || titleFa.length > 120) return fail('عنوان اعلان الزامی است (۲ تا ۱۲۰ کاراکتر).', 400);
      if (textFa.length < 2 || textFa.length > 600) return fail('متن اعلان الزامی است (۲ تا ۶۰۰ کاراکتر).', 400);
      db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?, ?, ?, 'admin')`).run(id, titleFa, textFa);
      db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, 'user.notify', 'user', ?, ?, ?)`).run(
        admin.id, String(id), JSON.stringify({ titleFa }), now,
      );
      return ok({ sent: true });
    }

    if (body.action === 'revoke-sessions') {
      if (target.role === 'admin' && target.id === admin.id) return fail('نمی‌توانید نشست حساب مدیر فعلی را باطل کنید.', 400);
      db.prepare(`UPDATE users SET token_version = COALESCE(token_version, 0) + 1, updated_at = ? WHERE id = ?`).run(now, id);
      db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, 'user.revoke_sessions', 'user', ?, '{}', ?)`).run(admin.id, String(id), now);
      return ok({ revoked: true });
    }

    return fail('عملیات پشتیبانی نمی‌شود.', 400);
  },
  { roles: ['admin'] },
);
