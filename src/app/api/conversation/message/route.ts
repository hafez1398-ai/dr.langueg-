import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail, enforceRateLimit } from '@/lib/api';
import { gatherConversationReply, persistTurn, registerConversationErrors, finalizeConversation } from '@/lib/ai/conversation-server';
import { getScenario } from '@/lib/ai/scenarios';
import { recordSkillEvidence } from '@/lib/learning/engine';

export const runtime = 'nodejs';

interface Body {
  sessionId?: string;
  message?: string;
}

/** POST /api/conversation/message → learner reply → AI persona response + coach feedback */
export const POST = withAuth(async ({ user, req }) => {
  const db = getDb();
  const body = await readJson<Body>(req);
  const sessionId = body.sessionId || '';
  const message = (body.message || '').trim();
  if (!sessionId) return fail('شناسهٔ جلسه نامعتبر است.');
  if (!message) return fail('پیام خالی است. جمله‌ای انگلیسی بنویس یا بگو.');
  if (message.length > 800) return fail('پیام بیش از حد طولانی است (حداکثر ۸۰۰ کاراکتر).');

  enforceRateLimit(`conv-msg:${user.id}`, 60, 60_000, 'تعداد پیام‌ها زیاد است. کمی صبر کن.');

  const session = db.prepare(`SELECT * FROM conversation_sessions WHERE id = ? AND user_id = ?`).get(sessionId, user.id) as
    | { id: string; scenario_id: string; status: string; turns: number; score: number }
    | undefined;
  if (!session) return fail('جلسهٔ مکالمه پیدا نشد.', 404);
  if (session.status !== 'active') return fail('این جلسه به پایان رسیده است. یک جلسهٔ جدید شروع کن.', 400);

  const scenario = getScenario(session.scenario_id);
  if (!scenario) return fail('سناریو پیدا نشد.', 404);

  const history = db
    .prepare(`SELECT role, content, translation_fa, feedback_fa FROM conversation_messages WHERE session_id = ? ORDER BY id`)
    .all(sessionId) as Array<{ role: string; content: string; translation_fa: string | null; feedback_fa: string | null }>;

  // The opening line is the first assistant message; the expected scenario step is assistantCount - 1
  const assistantCount = history.filter((h) => h.role === 'assistant').length;
  const expectedStep = Math.max(0, Math.min(scenario.steps.length - 1, assistantCount - 1));

  const reply = await gatherConversationReply({
    db,
    userId: user.id,
    scenario,
    stepIndex: expectedStep,
    history: history.map((h) => ({ role: h.role as 'user' | 'assistant', content: h.content, translationFa: h.translation_fa, feedbackFa: h.feedback_fa })),
    userText: message,
    level: user.level,
    name: user.name,
  });

  persistTurn(db, sessionId, message, reply);
  registerConversationErrors(db, user.id, reply.corrections);
  recordSkillEvidence(db, user.id, 'speaking', reply.turnScore, 0.12);

  let report = null;
  let activity = null;
  if (reply.finished) {
    const fin = finalizeConversation(db, user.id, sessionId);
    report = fin.report;
    activity = fin.activity;
  }

  return ok({
    sessionId,
    reply: {
      reply: reply.reply,
      translationFa: reply.translationFa,
      corrections: reply.corrections,
      feedbackFa: reply.feedbackFa,
      suggestions: reply.suggestions,
      finished: reply.finished,
      turnScore: reply.turnScore,
      provider: reply.provider,
    },
    report,
    activity,
    stepIndex: expectedStep,
  });
});
