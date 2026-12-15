import { getDb } from '@/lib/db';
import { withAuth, ok, enforceRateLimit } from '@/lib/api';
import { uid } from '@/lib/utils';

export const runtime = 'nodejs';

/** POST /api/placement/start → create a new placement session */
export const POST = withAuth(async ({ user }) => {
  enforceRateLimit(`placement:${user.id}`, 10, 10 * 60_000, 'تعداد شروع آزمون‌های تعیین سطح زیاد است.');

  const db = getDb();
  const open = db.prepare(`SELECT id FROM placement_sessions WHERE user_id = ? AND status = 'in_progress'`).get(user.id) as { id: string } | undefined;
  if (open) {
    // Reuse the in-progress session (answers are client-kept until submit)
    return ok({ sessionId: open.id, resumed: true });
  }
  const sessionId = uid('plc_');
  db.prepare(`INSERT INTO placement_sessions (id, user_id, status, current_step, total_steps, answers_json, started_at) VALUES (?, ?, 'in_progress', 0, 7, '[]', ?)`).run(
    sessionId, user.id, new Date().toISOString(),
  );
  return ok({ sessionId, resumed: false });
});
