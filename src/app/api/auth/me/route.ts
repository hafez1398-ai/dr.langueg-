import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { getSkillLevels, getUserStats } from '@/lib/learning/engine';
import { syncUserLevel } from '@/lib/learning/level';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  // Keep the stored level in line with real proof (promotions / decay).
  syncUserLevel(db, user.id);
  const row = db.prepare(`SELECT id, email, name, role, avatar_color, level, placement_level, plan, xp, streak, longest_streak, daily_goal_minutes, created_at FROM users WHERE id = ?`).get(user.id) as Record<string, unknown>;
  const profile = db.prepare(`SELECT native_language, learning_goal, interests, occupation, weekly_hours, onboarding_completed, settings_json FROM profiles WHERE user_id = ?`).get(user.id) as Record<string, unknown> | undefined;
  const unread = (db.prepare(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND is_read = 0`).get(user.id) as { c: number }).c;

  return ok({
    user: { ...row, profile: profile ? { ...profile, settings: safeJson(String(profile.settings_json || '{}'), {}) } : null },
    skills: getSkillLevels(db, user.id),
    stats: getUserStats(db, user.id),
    unreadNotifications: unread,
  });
});
