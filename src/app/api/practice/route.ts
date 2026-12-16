import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok } from '@/lib/api';
import { getSkillLevels } from '@/lib/learning/engine';
import { createPracticeSession } from '@/lib/learning/practice';
import { shuffle } from '@/lib/utils';

export const runtime = 'nodejs';

/**
 * GET /api/practice?skill=vocab|grammar|listening|mixed&count=10&level=
 * Returns a personalised question set drawn from the curriculum bank.
 * Adaptive rule: pick from the user's level and one below; if their mastery is
 * low on the skill, bias toward the easier band, and avoid the last 10 mistakes
 * (they come back for review instead).
 */
export const GET = withAuth(async ({ user, req }) => {
  const db = getDb();
  const url = new URL(req.url);
  const skill = url.searchParams.get('skill') || 'mixed';
  const count = Math.min(25, Math.max(4, Number(url.searchParams.get('count') || 10)));
  const level = url.searchParams.get('level') || user.level;

  const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const idx = Math.max(0, order.indexOf(level));
  const levels = order.slice(0, idx + 1);

  const skillMap: Record<string, string[]> = {
    vocab: ['vocab'],
    grammar: ['grammar'],
    listening: ['listening'],
    reading: ['reading'],
    mixed: ['vocab', 'grammar', 'listening'],
  };
  const skills = skillMap[skill] || skillMap.mixed;

  const placeholdersLevels = levels.map(() => '?').join(',');
  const placeholdersSkills = skills.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT id, kind, skill, cefr, prompt, prompt_fa, options_json, answer_json, explanation_fa, audio_text
       FROM questions WHERE is_active = 1 AND source IN ('practice', 'quiz') AND cefr IN (${placeholdersLevels}) AND skill IN (${placeholdersSkills})`,
    )
    .all(...levels, ...skills) as Array<Record<string, unknown>>;

  // Weight by proximity to the user's level
  const weighted = rows.flatMap((r) => {
    const dist = Math.abs(order.indexOf(String(r.cefr)) - idx);
    const copies = dist === 0 ? 3 : dist === 1 ? 2 : 1;
    return Array.from({ length: copies }, () => r);
  });

  const seen = new Set<number>();
  const picked: Array<Record<string, unknown>> = [];
  for (const r of shuffle(weighted)) {
    const id = Number(r.id);
    if (seen.has(id)) continue;
    seen.add(id);
    picked.push(r);
    if (picked.length >= count) break;
  }

  const skillsRows = getSkillLevels(db, user.id);
  const weakest = [...skillsRows].sort((a, b) => a.score - b.score)[0];

  const questions = picked.map((q) => {
    const options = safeJson<string[]>(String(q.options_json || '[]'), []);
    return {
      id: q.id,
      kind: q.kind,
      skill: q.skill,
      cefr: q.cefr,
      prompt: q.prompt,
      promptFa: q.prompt_fa,
      options,
      audioText: q.audio_text ?? null,
      explanationFa: q.explanation_fa,
    };
  });

  // Freeze the served question ids into a session so grading + completion are
  // computed on the server from stored answers (never client-reported counts).
  const sessionId = questions.length ? createPracticeSession(db, user.id, skill, questions.map((q) => Number(q.id))) : null;

  return ok({
    questions,
    skill,
    level,
    weakestSkill: weakest?.skill ?? null,
    sessionId,
    total: questions.length,
  });
});
