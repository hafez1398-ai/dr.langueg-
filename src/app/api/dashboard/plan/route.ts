import { getDb } from '@/lib/db';
import { withAuth, ok, readJson } from '@/lib/api';
import { buildDailyPlan, markPlanItemDone } from '@/lib/learning/planner';

export const runtime = 'nodejs';

export const GET = withAuth(async ({ user }) => {
  const db = getDb();
  const plan = buildDailyPlan(db, user.id);
  return ok(plan);
});

export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<{ action?: string; itemId?: string }>(req);
  if (body.action === 'regenerate') {
    const plan = buildDailyPlan(db, user.id, true);
    return ok(plan);
  }
  if (body.action === 'complete' && body.itemId) {
    markPlanItemDone(db, user.id, body.itemId);
    return ok({ completed: body.itemId });
  }
  const plan = buildDailyPlan(db, user.id);
  return ok(plan);
});
