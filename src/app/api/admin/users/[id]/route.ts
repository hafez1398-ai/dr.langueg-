import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

export const runtime = 'nodejs';

/** PATCH /api/admin/users/[id] → update role / status / plan / level */
export const PATCH = withAuth<{ id: string }>(
  async ({ params, req, user: admin }) => {
    const db = getDb();
    const id = Number(params.id);
    if (!id) return fail('شناسهٔ کاربر نامعتبر است.');
    const target = db.prepare(`SELECT id, role, status, plan FROM users WHERE id = ?`).get(id) as { id: number; role: string; status: string; plan: string } | undefined;
    if (!target) return fail('کاربر پیدا نشد.', 404);
    if (target.id === admin.id) {
      const body0 = await readJson<{ status?: string; role?: string }>(req);
      if (body0.status === 'suspended' || (body0.role && body0.role !== 'admin')) return fail('نمی‌توانید حساب مدیر فعلی را محدود یا تغییر نقش دهید.', 400);
    }
    const body = await readJson<{ name?: string; role?: string; status?: string; plan?: string; level?: string; dailyGoalMinutes?: number }>(req);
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
        updates.push('plan_expires_at = ?'); values.push(new Date(Date.now() + 30 * 86400000).toISOString());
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
          const settings = JSON.parse(String(prof.settings_json || '{}')) as Record<string, unknown>;
          if (settings && typeof settings === 'object' && 'levelReset' in settings) {
            delete settings.levelReset;
            db.prepare(`UPDATE profiles SET settings_json = ?, updated_at = ? WHERE user_id = ?`).run(JSON.stringify(settings), new Date().toISOString(), id);
          }
        }
      } catch {
        /* reset metadata is best-effort here — never block the admin update */
      }
    }
    db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json) VALUES (?, 'user.update', 'user', ?, ?)`).run(admin.id, String(id), JSON.stringify(body));

    const updated = db.prepare(`SELECT id, name, email, role, level, plan, status, xp, streak, daily_goal_minutes FROM users WHERE id = ?`).get(id);
    return ok({ user: updated });
  },
  { roles: ['admin'] },
);
