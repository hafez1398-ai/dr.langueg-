import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { hashPassword, validatePassword, verifyPassword } from '@/lib/auth';
import { syncUserLevel } from '@/lib/learning/level';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  syncUserLevel(db, user.id);
  const u = db.prepare(`SELECT id, email, name, role, avatar_color, level, placement_level, plan, daily_goal_minutes, created_at FROM users WHERE id = ?`).get(user.id);
  const p = db.prepare(`SELECT native_language, learning_goal, interests, occupation, weekly_hours, onboarding_completed, settings_json FROM profiles WHERE user_id = ?`).get(user.id);
  return ok({ user: u, profile: p });
});

interface Body {
  name?: string;
  dailyGoalMinutes?: number;
  avatarColor?: string;
  learningGoal?: string;
  interests?: string;
  occupation?: string;
  weeklyHours?: number;
  nativeLanguage?: string;
  currentPassword?: string;
  newPassword?: string;
}

export const PUT = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const errors: string[] = [];

  if (body.name !== undefined) {
    const name = body.name.trim();
    if (name.length < 2) errors.push('نام باید حداقل ۲ کاراکتر باشد.');
    else db.prepare(`UPDATE users SET name = ?, updated_at = ? WHERE id = ?`).run(name, new Date().toISOString(), user.id);
  }
  if (body.dailyGoalMinutes !== undefined) {
    const g = Number(body.dailyGoalMinutes);
    if (![5, 10, 15, 20, 30, 45, 60].includes(g)) errors.push('هدف روزانه باید یکی از مقادیر مجاز باشد.');
    else db.prepare(`UPDATE users SET daily_goal_minutes = ? WHERE id = ?`).run(g, user.id);
  }
  if (body.avatarColor !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(body.avatarColor)) errors.push('رنگ آواتار نامعتبر است.');
    else db.prepare(`UPDATE users SET avatar_color = ? WHERE id = ?`).run(body.avatarColor, user.id);
  }

  // profile fields
  const p = db.prepare(`SELECT user_id FROM profiles WHERE user_id = ?`).get(user.id);
  if (!p) db.prepare(`INSERT INTO profiles (user_id) VALUES (?)`).run(user.id);
  if (body.learningGoal !== undefined) db.prepare(`UPDATE profiles SET learning_goal = ?, updated_at = ? WHERE user_id = ?`).run(body.learningGoal, new Date().toISOString(), user.id);
  if (body.interests !== undefined) db.prepare(`UPDATE profiles SET interests = ?, updated_at = ? WHERE user_id = ?`).run(String(body.interests).slice(0, 300), new Date().toISOString(), user.id);
  if (body.occupation !== undefined) db.prepare(`UPDATE profiles SET occupation = ?, updated_at = ? WHERE user_id = ?`).run(String(body.occupation).slice(0, 100), new Date().toISOString(), user.id);
  if (body.weeklyHours !== undefined) {
    const h = Number(body.weeklyHours);
    if (h >= 1 && h <= 40) db.prepare(`UPDATE profiles SET weekly_hours = ?, updated_at = ? WHERE user_id = ?`).run(Math.round(h), new Date().toISOString(), user.id);
  }
  if (body.nativeLanguage !== undefined && ['fa', 'en', 'ar', 'tr', 'other'].includes(body.nativeLanguage)) {
    db.prepare(`UPDATE profiles SET native_language = ?, updated_at = ? WHERE user_id = ?`).run(body.nativeLanguage, new Date().toISOString(), user.id);
  }

  // password change
  if (body.newPassword) {
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(user.id) as { password_hash: string };
    if (!body.currentPassword || !verifyPassword(body.currentPassword, row.password_hash)) {
      errors.push('رمز عبور فعلی نادرست است.');
    } else {
      const err = validatePassword(body.newPassword);
      if (err) errors.push(err);
      else db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(hashPassword(body.newPassword), new Date().toISOString(), user.id);
    }
  }

  if (errors.length) return fail(errors[0], 400, { errors });
  return ok({ updated: true });
});
