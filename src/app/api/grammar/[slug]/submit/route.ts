import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { recordSkillEvidence, logActivity } from '@/lib/learning/engine';
import { markPlanItemDone } from '@/lib/learning/planner';
import { updateMastery } from '@/lib/learning/mastery';

export const runtime = 'nodejs';

interface Body {
  answers?: Array<{ questionId: number; answerIndex: number }>;
}

/** POST /api/grammar/[slug]/submit → evaluate answers, update mastery + skill */
export const POST = withAuth<{ slug: string }>(async ({ user, params, req }) => {
  const db = getDb();
  const topic = db.prepare(`SELECT id, slug, title_fa, cefr FROM grammar_topics WHERE slug = ?`).get(params.slug) as
    | { id: number; slug: string; title_fa: string; cefr: string }
    | undefined;
  if (!topic) return fail('موضوع گرامری پیدا نشد.', 404);

  const body = await readJson<Body>(req);
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const questions = db.prepare(`SELECT id, options_json, answer_json, explanation_fa FROM questions WHERE topic_id = ? AND source = 'practice'`).all(topic.id) as
    Array<{ id: number; options_json: string; answer_json: string; explanation_fa: string }>;

  const byId = new Map(answers.map((a) => [Number(a.questionId), Number(a.answerIndex)]));
  let correct = 0;
  let answered = 0;
  const details: Array<{ questionId: number; correct: boolean; correctIndex: number; explanationFa: string }> = [];

  for (const q of questions) {
    const options = safeJson<string[]>(q.options_json, []);
    const answer = safeJson<string>(q.answer_json, '');
    const correctIndex = options.indexOf(answer);
    const chosen = byId.get(q.id);
    const isCorrect = chosen !== undefined && chosen === correctIndex;
    if (chosen !== undefined) answered += 1;
    if (isCorrect) correct += 1;

    // Record attempt
    db.prepare(`INSERT INTO question_attempts (user_id, question_id, context, correct, response_text) VALUES (?, ?, 'grammar', ?, ?)`).run(
      user.id, q.id, isCorrect ? 1 : 0, chosen !== undefined ? options[chosen] ?? '' : '',
    );
    details.push({ questionId: q.id, correct: isCorrect, correctIndex, explanationFa: q.explanation_fa });
  }

  const total = questions.length || 1;
  const ratio = correct / total;
  const observation = Math.round(ratio * 100);

  // Update topic mastery (EMA)
  const existing = db.prepare(`SELECT mastery, attempts, correct FROM user_grammar WHERE user_id = ? AND topic_id = ?`).get(user.id, topic.id) as
    | { mastery: number; attempts: number; correct: number }
    | undefined;
  const newMastery = existing ? updateMastery(existing.mastery, observation, 0.35) : observation;
  const status = newMastery >= 85 ? 'mastered' : newMastery >= 40 ? 'review' : 'learning';
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_grammar (user_id, topic_id, mastery, attempts, correct, status, last_practiced_at) VALUES (?, ?, ?, 1, ?, ?, ?)
     ON CONFLICT(user_id, topic_id) DO UPDATE SET mastery = excluded.mastery, attempts = user_grammar.attempts + 1, correct = user_grammar.correct + excluded.correct,
       status = excluded.status, last_practiced_at = excluded.last_practiced_at`,
  ).run(user.id, topic.id, newMastery, correct, status, now);

  recordSkillEvidence(db, user.id, 'grammar', observation, 0.2);

  let activity = null;
  if (ratio >= 0.6) {
    activity = logActivity(db, user.id, { kind: 'grammar', refId: topic.slug, labelFa: `گرامر «${topic.title_fa}»`, xp: 15, minutes: 5, score: observation });
    markPlanItemDone(db, user.id, `grammar-${topic.slug}`);
    markPlanItemDone(db, user.id, 'weak-grammar');
  }

  return ok({
    total,
    answered,
    correct,
    score: observation,
    mastery: newMastery,
    status,
    details,
    activity,
  });
});
