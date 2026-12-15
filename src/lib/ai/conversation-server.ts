import type { DB } from '@/lib/db';
import { generateConversationReply, saveConversationTurn, registerConversationErrors as registerErrors, buildConversationReport, type ConversationTurn, type ConversationReply } from './conversation';
import type { Scenario } from './scenarios';
import { logActivity, type ActivityResult } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';
import { logAiUsage } from './usage';

/** DB-aware conversation helpers used by API routes. */

export async function gatherConversationReply(args: {
  db: DB;
  userId: number;
  scenario: Scenario;
  stepIndex: number;
  history: ConversationTurn[];
  userText: string;
  level: string;
  name?: string | null;
}): Promise<ConversationReply> {
  const started = Date.now();
  const reply = await generateConversationReply({
    scenario: args.scenario,
    stepIndex: args.stepIndex,
    history: args.history,
    userText: args.userText,
    level: args.level,
    name: args.name,
  });
  try {
    logAiUsage(args.db, {
      userId: args.userId,
      provider: reply.provider,
      model: reply.provider === 'local' ? 'lingua-rule-engine' : 'external',
      purpose: 'conversation',
      latencyMs: Date.now() - started,
      success: true,
    });
  } catch {
    /* usage logging is best-effort */
  }
  return reply;
}

export function persistTurn(db: DB, sessionId: string, userText: string, reply: ConversationReply): void {
  saveConversationTurn(db, sessionId, userText, reply);
}

export function registerConversationErrors(db: DB, userId: number, corrections: ConversationReply['corrections']): void {
  registerErrors(db, userId, corrections);
}

export interface FinalizeResult {
  report: ReturnType<typeof buildConversationReport>;
  activity: ActivityResult | null;
}

/** Complete the session, build the report and award XP once. */
export function finalizeConversation(db: DB, userId: number, sessionId: string, _titleFa?: string): FinalizeResult {
  const session = db.prepare(`SELECT status, score, scenario_id, turns FROM conversation_sessions WHERE id = ? AND user_id = ?`).get(sessionId, userId) as
    | { status: string; score: number; scenario_id: string; turns: number }
    | undefined;
  if (!session) return { report: null, activity: null };

  const wasCompleted = session.status === 'completed';
  const report = buildConversationReport(db, sessionId);

  let activity: ActivityResult | null = null;
  if (!wasCompleted && report) {
    const xp = Math.max(15, Math.round(15 + (report.score / 100) * 20));
    const minutes = Math.max(2, Math.round(report.turns * 1.2));
    activity = logActivity(db, userId, {
      kind: 'conversation',
      refId: session.scenario_id,
      labelFa: `مکالمهٔ «${report.scenarioTitleFa}»`,
      xp,
      minutes,
      score: report.score,
    });
    markPlanItemDone(db, userId, 'conversation-daily');
    markPlanItemDone(db, userId, 'weak-speaking');
  }
  return { report, activity };
}
