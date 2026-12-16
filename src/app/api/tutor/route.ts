import { getDb, safeJson } from '@/lib/db';
import { getEntitlements } from '@/lib/settings';
import { withAuth, ok, readJson, fail, enforceRateLimit } from '@/lib/api';
import { askTutor } from '@/lib/ai/tutor';
import { logAiUsage } from '@/lib/ai/usage';
import { recordSkillEvidence, logActivity } from '@/lib/learning/engine';
import { detectErrors, recordErrorPatterns } from '@/lib/ai/errors';
import { uid } from '@/lib/utils';
import { englishRatio } from '@/lib/persian';
import { TUTOR_QUICK_PROMPTS } from '@/content/gamification';

export const runtime = 'nodejs';

/** GET /api/tutor?sessionId= → messages of a tutor session, or list of sessions */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  if (sessionId) {
    const session = db.prepare(`SELECT id, title, created_at FROM tutor_sessions WHERE id = ? AND user_id = ?`).get(sessionId, user.id) as
      | { id: string; title: string; created_at: string }
      | undefined;
    if (!session) return fail('جلسهٔ گفتگو پیدا نشد.', 404);
    const msgs = db.prepare(`SELECT id, role, content, meta_json, created_at FROM tutor_messages WHERE session_id = ? ORDER BY id`).all(sessionId) as Array<Record<string, unknown>>;
    return ok({ session, messages: msgs.map((m) => ({ id: m.id, role: m.role, content: m.content, meta: safeJson<Record<string, unknown>>(String(m.meta_json || '{}'), {}), createdAt: m.created_at })) });
  }
  const sessions = db.prepare(`SELECT id, title, created_at, updated_at FROM tutor_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20`).all(user.id) as Array<Record<string, unknown>>;
  return ok({ sessions, quickPrompts: TUTOR_QUICK_PROMPTS });
});

interface Body {
  sessionId?: string;
  message?: string;
}

/** POST /api/tutor → ask the AI tutor a question */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const message = (body.message || '').trim();
  if (!message) return fail('سؤالت را بنویس.');
  if (message.length > 1200) return fail('پیام بیش از حد طولانی است.');

  enforceRateLimit(`tutor:${user.id}`, 40, 60_000, 'تعداد پیام‌ها زیاد است. کمی صبر کن.');
  // Daily quota derived from the admin limits × the learner's active plan.
  const planRow = db.prepare(`SELECT plan, plan_expires_at FROM users WHERE id = ?`).get(user.id) as { plan: string; plan_expires_at: string | null } | undefined;
  const dailyLimit = getEntitlements(db, planRow || {}).tutorDailyMessages;
  if (user.role === 'student') {
    const todayCount = (db.prepare(`SELECT COUNT(*) c FROM tutor_messages WHERE role = 'user' AND session_id IN (SELECT id FROM tutor_sessions WHERE user_id = ?) AND created_at >= ?`).get(user.id, new Date(Date.now() - 24 * 3600 * 1000).toISOString()) as { c: number }).c;
    if (todayCount >= dailyLimit) {
      return fail(`سهمیهٔ روزانهٔ گفتگو با معلم هوشمند (${dailyLimit} پیام) تمام شده است. فردا دوباره سر بزن یا اشتراکت را ارتقا بده.`, 429);
    }
  }

  let sessionId = body.sessionId;
  if (sessionId) {
    const exists = db.prepare(`SELECT id FROM tutor_sessions WHERE id = ? AND user_id = ?`).get(sessionId, user.id);
    if (!exists) return fail('جلسهٔ گفتگو پیدا نشد.', 404);
  } else {
    sessionId = uid('tut_');
    db.prepare(`INSERT INTO tutor_sessions (id, user_id, title) VALUES (?, ?, ?)`).run(sessionId, user.id, message.slice(0, 60));
  }

  const historyRows = db.prepare(`SELECT role, content FROM tutor_messages WHERE session_id = ? ORDER BY id DESC LIMIT 10`).all(sessionId) as Array<{ role: string; content: string }>;
  const history = historyRows.reverse().map((h) => ({ role: h.role as 'user' | 'assistant', content: h.content }));

  const started = Date.now();
  const reply = await askTutor({ db, userId: user.id, message, history });
  const latency = Date.now() - started;

  db.prepare(`INSERT INTO tutor_messages (session_id, role, content) VALUES (?, 'user', ?)`).run(sessionId, message);
  db.prepare(`INSERT INTO tutor_messages (session_id, role, content, meta_json) VALUES (?, 'assistant', ?, ?)`).run(
    sessionId, reply.answer, JSON.stringify({ followUps: reply.followUps, corrections: reply.corrections, provider: reply.provider, suggestedPractice: reply.suggestedPractice }),
  );
  db.prepare(`UPDATE tutor_sessions SET updated_at = ? WHERE id = ?`).run(new Date().toISOString(), sessionId);
  db.prepare(`UPDATE tutor_sessions SET title = ? WHERE id = ? AND title = 'گفتگو با معلم هوشمند'`).run(message.slice(0, 60), sessionId);

  logAiUsage(db, { userId: user.id, provider: reply.provider, model: reply.provider === 'local' ? 'lingua-rule-engine' : 'external', purpose: 'tutor', latencyMs: latency, success: true });

  // Update learner profile from the interaction
  if (reply.corrections.length) {
    recordErrorPatterns(db, user.id, reply.corrections.map((c) => ({ code: 'tutor-correction', titleFa: c.titleFa, explanationFa: c.explanationFa, wrong: c.wrong, correct: c.correct, severity: 'medium' as const })));
  }
  const rawErrors = detectErrors(message);
  if (rawErrors.length) recordErrorPatterns(db, user.id, rawErrors);
  // Note: the six core skills do not include a separate "writing" track; an
  // English sentence in the tutor chat counts as speaking/grammar evidence
  // depending on whether it needed corrections.
  if (englishRatio(message) > 0.5 && message.split(/\s+/).length >= 4) {
    recordSkillEvidence(db, user.id, reply.corrections.length ? 'grammar' : 'speaking', reply.corrections.length ? 45 : 80, 0.08);
  }

  // Award a tiny XP the first time the learner uses the tutor each day
  const usedToday = (db.prepare(`SELECT COUNT(*) c FROM activity_log WHERE user_id = ? AND kind = 'tutor' AND day = date('now')`).get(user.id) as { c: number }).c;
  let activity = null;
  if (usedToday === 0) activity = logActivity(db, user.id, { kind: 'tutor', labelFa: 'گفتگو با معلم هوشمند', xp: 10, minutes: 3 });

  return ok({
    sessionId,
    reply: { answer: reply.answer, followUps: reply.followUps, corrections: reply.corrections, provider: reply.provider, suggestedPractice: reply.suggestedPractice },
    activity,
  });
});
