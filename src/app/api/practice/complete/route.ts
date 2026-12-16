import { getDb } from '@/lib/db';
import { withAuth, ok, readJson } from '@/lib/api';
import { logActivity, recordSkillEvidence } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';

export const runtime = 'nodejs';

interface Body {
  skill?: string;
  total?: number;
  correct?: number;
  minutes?: number;
}

/** POST /api/practice/complete → log the session result and award XP */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const total = Math.max(1, Number(body.total || 1));
  const correct = Math.max(0, Math.min(total, Number(body.correct || 0)));
  const skill = body.skill || 'mixed';
  const ratio = correct / total;
  const score = Math.round(ratio * 100);
  const minutes = Math.min(60, Math.max(1, Number(body.minutes || Math.ceil(total * 0.5))));

  const labelMap: Record<string, string> = {
    vocab: 'تمرین واژگان', grammar: 'تمرین گرامر', listening: 'تمرین شنیداری', mixed: 'تمرین ترکیبی', reading: 'تمرین درک مطلب',
  };
  const xp = Math.max(8, Math.round(10 + ratio * 20));

  const activity = logActivity(db, user.id, { kind: 'quiz', refId: skill, labelFa: labelMap[skill] || 'تمرین', xp, minutes, score });
  if (skill !== 'mixed') recordSkillEvidence(db, user.id, skill, score, 0.15);
  else {
    for (const s of ['vocab', 'grammar', 'listening']) recordSkillEvidence(db, user.id, s, score, 0.08);
  }
  markPlanItemDone(db, user.id, `weak-${skill}`);
  markPlanItemDone(db, user.id, 'quiz-daily');
  markPlanItemDone(db, user.id, 'weak-vocab');
  markPlanItemDone(db, user.id, 'weak-listening');

  return ok({
    score, xpAwarded: activity.xpAwarded, totalXp: activity.totalXp, streak: activity.streak,
    newAchievements: activity.newAchievements, leveledUp: activity.leveledUp, levelDown: activity.levelDown, level: activity.level,
  });
});
