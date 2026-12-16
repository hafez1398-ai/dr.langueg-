import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import {
  vocabularySchema, grammarTopicSchema, storySchema, pronunciationSchema,
  zodErrorFa, slugify, uniqueId, grammarQuestionBoundsOk,
} from '@/lib/cms';

export const runtime = 'nodejs';

/** GET /api/admin/content?type=vocab|grammar|story|pronunciation&q=&page= → CMS listings */
export const GET = withAuth(
  async ({ req }) => {
    const db = getDb();
    const url = new URL(req.url);
    const type = url.searchParams.get('type') || 'vocab';
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = 15;

    if (type === 'vocab') {
      const where = q ? `WHERE lower(word) LIKE ? OR meaning_fa LIKE ?` : '';
      const params = q ? [`%${q}%`, `%${q}%`] : [];
      const total = (db.prepare(`SELECT COUNT(*) c FROM vocabulary ${where}`).get(...params) as { c: number }).c;
      const rows = db.prepare(`SELECT * FROM vocabulary ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;
      return ok({
        type, total, page, pages: Math.max(1, Math.ceil(total / pageSize)),
        items: rows.map((v) => ({
          id: v.id, word: v.word, ipa: v.ipa, meaningFa: v.meaning_fa, definitionEn: v.definition_en, partOfSpeech: v.part_of_speech,
          exampleEn: v.example_en, exampleFa: v.example_fa, level: v.level, category: v.category, imageKey: v.image_key,
          isCustom: Boolean(v.is_custom),
        })),
      });
    }
    if (type === 'grammar') {
      const where = q ? `WHERE lower(title_en) LIKE ? OR title_fa LIKE ? OR lower(slug) LIKE ?` : '';
      const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
      const rows = db.prepare(`SELECT id, slug, title_en, title_fa, cefr, category, summary_fa, is_custom, (SELECT COUNT(*) FROM questions q WHERE q.topic_id = grammar_topics.id AND q.source = 'practice') q_count FROM grammar_topics ${where} ORDER BY sort_order, id LIMIT 200`).all(...params) as Array<Record<string, unknown>>;
      return ok({
        type, total: rows.length, page: 1, pages: 1,
        items: rows.map((g) => ({
          id: g.id, slug: g.slug, titleEn: g.title_en, titleFa: g.title_fa, cefr: g.cefr, category: g.category, summaryFa: g.summary_fa,
          questionCount: g.q_count, isCustom: Boolean(g.is_custom),
        })),
      });
    }
    if (type === 'story') {
      const rows = db.prepare(`SELECT id, title_en, title_fa, level, summary_fa, xp, estimated_minutes, is_published, is_custom FROM stories ORDER BY sort_order, id`).all() as Array<Record<string, unknown>>;
      return ok({
        type, total: rows.length, page: 1, pages: 1,
        items: rows.map((s) => ({
          id: s.id, titleEn: s.title_en, titleFa: s.title_fa, level: s.level, summaryFa: s.summary_fa, xp: s.xp,
          estimatedMinutes: s.estimated_minutes, isPublished: Boolean(s.is_published), isCustom: Boolean(s.is_custom),
        })),
      });
    }
    if (type === 'pronunciation') {
      const rows = db.prepare(`SELECT * FROM pronunciation_items ORDER BY sort_order, id`).all() as Array<Record<string, unknown>>;
      return ok({
        type, total: rows.length, page: 1, pages: 1,
        items: rows.map((r) => ({
          id: r.id, sound: r.sound, category: r.category, word: r.word, ipa: r.ipa, sentenceEn: r.sentence_en, sentenceFa: r.sentence_fa,
          tipFa: r.tip_fa, level: r.level, contrastWord: r.contrast_word, contrastIpa: r.contrast_ipa, isCustom: Boolean(r.is_custom),
        })),
      });
    }
    return fail('نوع محتوا نامعتبر است.');
  },
  { roles: ['admin'] },
);

interface Body {
  type?: string;
  action?: 'create' | 'update' | 'delete' | 'toggle' | 'get';
  id?: number | string;
  data?: Record<string, unknown>;
}

/** Full item fetch for editing (answers included — admin only). */
function loadItem(db: ReturnType<typeof getDb>, type: string, id: string | number): Record<string, unknown> | null {
  if (type === 'vocab') return (db.prepare(`SELECT * FROM vocabulary WHERE id = ?`).get(Number(id)) as Record<string, unknown>) ?? null;
  if (type === 'grammar') {
    const t = db.prepare(`SELECT * FROM grammar_topics WHERE id = ?`).get(Number(id)) as Record<string, unknown> | undefined;
    if (!t) return null;
    const qs = db.prepare(`SELECT id, prompt, prompt_fa, options_json, answer_json, explanation_fa, sort_order FROM questions WHERE topic_id = ? AND source = 'practice' ORDER BY sort_order, id`).all(t.id) as Array<Record<string, unknown>>;
    return {
      ...t,
      rules: safeJson(String(t.rules_json || '[]'), []),
      examples: safeJson(String(t.examples_json || '[]'), []),
      commonErrors: safeJson(String(t.common_errors_json || '[]'), []),
      questions: qs.map((q) => {
        const options = safeJson<string[]>(String(q.options_json || '[]'), []);
        const answer = safeJson<string>(String(q.answer_json || '""'), '');
        return {
          id: q.id, prompt: q.prompt, promptFa: q.prompt_fa, options, answerIndex: options.indexOf(answer),
          explanationFa: q.explanation_fa, sortOrder: q.sort_order,
        };
      }),
    };
  }
  if (type === 'story') {
    const s = db.prepare(`SELECT * FROM stories WHERE id = ?`).get(String(id)) as Record<string, unknown> | undefined;
    if (!s) return null;
    return {
      ...s,
      paragraphs: safeJson(String(s.body_json || '[]'), []),
      vocab: safeJson(String(s.vocab_json || '[]'), []),
      questions: safeJson(String(s.questions_json || '[]'), []),
    };
  }
  if (type === 'pronunciation') return (db.prepare(`SELECT * FROM pronunciation_items WHERE id = ?`).get(String(id)) as Record<string, unknown>) ?? null;
  return null;
}

/** POST /api/admin/content → create/update/delete/toggle vocabulary, grammar, stories, pronunciation */
export const POST = withAuth(
  async ({ req, user: admin }) => {
    const db = getDb();
    const body = await readJson<Body>(req);
    const d = body.data || {};
    const now = new Date().toISOString();
    const audit = (action: string, entityId: string, meta: Record<string, unknown> = {}) => {
      db.prepare(`INSERT INTO audit_log (user_id, action, entity, entity_id, meta_json, created_at) VALUES (?, ?, 'content', ?, ?, ?)`)
        .run(admin.id, `content.${action}`, entityId, JSON.stringify(meta), now);
    };

    // ── detail fetch (edit modal prefill) ──
    if (body.action === 'get') {
      if (!body.type || body.id === undefined) return fail('نوع و شناسه لازم است.');
      const item = loadItem(db, body.type, body.id);
      if (!item) return fail('مورد پیدا نشد.', 404);
      return ok({ item });
    }

    // ─────────────── Vocabulary ───────────────
    if (body.type === 'vocab') {
      if (body.action === 'create' || body.action === 'update') {
        const parsed = vocabularySchema.safeParse(d);
        if (!parsed.success) return fail(zodErrorFa(parsed.error), 400);
        const v = parsed.data;
        if (body.action === 'create') {
          const exists = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?)`).get(v.word);
          if (exists) return fail('این واژه از قبل وجود دارد.');
          const info = db.prepare(
            `INSERT INTO vocabulary (word, ipa, meaning_fa, definition_en, part_of_speech, example_en, example_fa, level, category, image_key, synonyms_json, antonyms_json, family_json, is_custom)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
          ).run(v.word, v.ipa, v.meaningFa, v.definitionEn, v.partOfSpeech, v.exampleEn, v.exampleFa, v.level, v.category, v.imageKey, JSON.stringify(v.synonyms), JSON.stringify(v.antonyms), JSON.stringify(v.family));
          const newId = Number(info.lastInsertRowid);
          audit('create', String(newId), { word: v.word });
          return ok({ id: newId });
        }
        if (!body.id) return fail('شناسهٔ واژه لازم است.');
        const dup = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?) AND id != ?`).get(v.word, Number(body.id));
        if (dup) return fail('واژهٔ دیگری با همین املای انگلیسی وجود دارد.');
        db.prepare(
          `UPDATE vocabulary SET word = ?, ipa = ?, meaning_fa = ?, definition_en = ?, part_of_speech = ?, example_en = ?, example_fa = ?, level = ?, category = ?, image_key = ?, synonyms_json = ?, antonyms_json = ?, family_json = ?, is_custom = 1 WHERE id = ?`,
        ).run(v.word, v.ipa, v.meaningFa, v.definitionEn, v.partOfSpeech, v.exampleEn, v.exampleFa, v.level, v.category, v.imageKey, JSON.stringify(v.synonyms), JSON.stringify(v.antonyms), JSON.stringify(v.family), Number(body.id));
        audit('update', String(body.id), { word: v.word });
        return ok({ updated: true });
      }
      if (body.action === 'delete' && body.id) {
        db.prepare(`DELETE FROM vocabulary WHERE id = ?`).run(Number(body.id));
        audit('delete', String(body.id));
        return ok({ deleted: true });
      }
    }

    // ─────────────── Grammar topics (+ questions) ───────────────
    if (body.type === 'grammar') {
      if (body.action === 'create') {
        const parsed = grammarTopicSchema.safeParse(d);
        if (!parsed.success) return fail(zodErrorFa(parsed.error), 400);
        const g = parsed.data;
        for (const q of g.questions) {
          if (!grammarQuestionBoundsOk(q)) return fail('پاسخ درست یکی از سؤال‌ها خارج از گزینه‌هاست.', 400);
        }
        let slug = g.slug.trim() ? slugify(g.slug) : slugify(g.titleEn);
        if (!slug) slug = uniqueId('topic');
        if (db.prepare(`SELECT id FROM grammar_topics WHERE slug = ?`).get(slug)) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
        const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM grammar_topics`).get() as { m: number }).m;
        const tx = db.transaction(() => {
          const info = db.prepare(
            `INSERT INTO grammar_topics (slug, title_en, title_fa, cefr, category, summary_fa, explanation_fa, rules_json, examples_json, common_errors_json, sort_order, is_custom)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,1)`,
          ).run(slug, g.titleEn, g.titleFa, g.cefr, g.category, g.summaryFa, g.explanationFa, JSON.stringify(g.rules), JSON.stringify(g.examples), JSON.stringify(g.commonErrors), maxOrder + 1);
          const topicId = Number(info.lastInsertRowid);
          const insQ = db.prepare(
            `INSERT INTO questions (kind, skill, cefr, topic_id, prompt, prompt_fa, options_json, answer_json, explanation_fa, difficulty, source, sort_order, is_custom)
             VALUES ('mcq', 'grammar', ?, ?, ?, ?, ?, ?, ?, 0.5, 'practice', ?, 1)`,
          );
          g.questions.forEach((q, qi) => {
            insQ.run(g.cefr, topicId, q.prompt, q.promptFa, JSON.stringify(q.options), JSON.stringify(q.options[q.answerIndex]), q.explanationFa, qi);
          });
          return topicId;
        });
        const topicId = tx();
        audit('create', String(topicId), { slug, titleFa: g.titleFa });
        return ok({ id: topicId, slug });
      }
      if (body.action === 'update' && body.id) {
        const parsed = grammarTopicSchema.safeParse(d);
        if (!parsed.success) return fail(zodErrorFa(parsed.error), 400);
        const g = parsed.data;
        for (const q of g.questions) {
          if (!grammarQuestionBoundsOk(q)) return fail('پاسخ درست یکی از سؤال‌ها خارج از گزینه‌هاست.', 400);
        }
        const existing = db.prepare(`SELECT id FROM grammar_topics WHERE id = ?`).get(Number(body.id));
        if (!existing) return fail('موضوع گرامری پیدا نشد.', 404);
        const tx = db.transaction(() => {
          db.prepare(
            `UPDATE grammar_topics SET title_en = ?, title_fa = ?, cefr = ?, category = ?, summary_fa = ?, explanation_fa = ?, rules_json = ?, examples_json = ?, common_errors_json = ?, is_custom = 1 WHERE id = ?`,
          ).run(g.titleEn, g.titleFa, g.cefr, g.category, g.summaryFa, g.explanationFa, JSON.stringify(g.rules), JSON.stringify(g.examples), JSON.stringify(g.commonErrors), Number(body.id));
          // Replace the authored question set. Learner attempt history references
          // question ids (question_attempts) — keep existing rows when ids match.
          const existingQs = db.prepare(`SELECT id FROM questions WHERE topic_id = ? AND source = 'practice'`).all(Number(body.id)) as Array<{ id: number }>;
          const keepIds = new Set<number>();
          const updQ = db.prepare(`UPDATE questions SET prompt = ?, prompt_fa = ?, options_json = ?, answer_json = ?, explanation_fa = ?, cefr = ?, sort_order = ?, is_custom = 1 WHERE id = ?`);
          const insQ = db.prepare(
            `INSERT INTO questions (kind, skill, cefr, topic_id, prompt, prompt_fa, options_json, answer_json, explanation_fa, difficulty, source, sort_order, is_custom)
             VALUES ('mcq', 'grammar', ?, ?, ?, ?, ?, ?, ?, 0.5, 'practice', ?, 1)`,
          );
          // Previously stored questions in order map 1:1 to incoming ones when no id is supplied
          g.questions.forEach((q, qi) => {
            const targetId = (typeof (q as { id?: number }).id === 'number' ? (q as { id?: number }).id : undefined) ?? existingQs[qi]?.id;
            if (targetId && existingQs.some((e) => e.id === targetId)) {
              updQ.run(q.prompt, q.promptFa, JSON.stringify(q.options), JSON.stringify(q.options[q.answerIndex]), q.explanationFa, g.cefr, qi, targetId);
              keepIds.add(targetId);
            } else {
              insQ.run(g.cefr, Number(body.id), q.prompt, q.promptFa, JSON.stringify(q.options), JSON.stringify(q.options[q.answerIndex]), q.explanationFa, qi);
            }
          });
          for (const e of existingQs) {
            if (!keepIds.has(e.id)) db.prepare(`DELETE FROM questions WHERE id = ?`).run(e.id);
          }
        });
        tx();
        audit('update', String(body.id), { titleFa: g.titleFa });
        return ok({ updated: true });
      }
      if (body.action === 'delete' && body.id) {
        const exists = db.prepare(`SELECT id FROM grammar_topics WHERE id = ?`).get(Number(body.id));
        if (!exists) return fail('موضوع گرامری پیدا نشد.', 404);
        const tx = db.transaction(() => {
          db.prepare(`DELETE FROM questions WHERE topic_id = ? AND source = 'practice'`).run(Number(body.id));
          db.prepare(`DELETE FROM grammar_topics WHERE id = ?`).run(Number(body.id));
        });
        tx();
        audit('delete', String(body.id));
        return ok({ deleted: true });
      }
    }

    // ─────────────── Stories ───────────────
    if (body.type === 'story') {
      if (body.action === 'create' || body.action === 'update') {
        const parsed = storySchema.safeParse(d);
        if (!parsed.success) return fail(zodErrorFa(parsed.error), 400);
        const s = parsed.data;
        for (const q of s.questions) {
          if (q.answerIndex < 0 || q.answerIndex >= q.options.length) return fail('پاسخ درست یکی از سؤال‌ها خارج از گزینه‌هاست.', 400);
        }
        if (body.action === 'create') {
          const id = uniqueId('story');
          const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM stories`).get() as { m: number }).m;
          db.prepare(
            `INSERT INTO stories (id, title_en, title_fa, level, summary_fa, cover_key, body_json, vocab_json, questions_json, xp, estimated_minutes, sort_order, is_published, is_custom)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
          ).run(id, s.titleEn, s.titleFa, s.level, s.summaryFa, s.coverKey, JSON.stringify(s.paragraphs), JSON.stringify(s.vocab), JSON.stringify(s.questions), s.xp, s.estimatedMinutes, maxOrder + 1, s.isPublished ? 1 : 0);
          audit('create', id, { titleFa: s.titleFa });
          return ok({ id });
        }
        if (!body.id) return fail('شناسهٔ داستان لازم است.');
        const exists = db.prepare(`SELECT id FROM stories WHERE id = ?`).get(String(body.id));
        if (!exists) return fail('داستان پیدا نشد.', 404);
        db.prepare(
          `UPDATE stories SET title_en = ?, title_fa = ?, level = ?, summary_fa = ?, cover_key = ?, body_json = ?, vocab_json = ?, questions_json = ?, xp = ?, estimated_minutes = ?, is_published = ?, is_custom = 1 WHERE id = ?`,
        ).run(s.titleEn, s.titleFa, s.level, s.summaryFa, s.coverKey, JSON.stringify(s.paragraphs), JSON.stringify(s.vocab), JSON.stringify(s.questions), s.xp, s.estimatedMinutes, s.isPublished ? 1 : 0, String(body.id));
        audit('update', String(body.id), { titleFa: s.titleFa });
        return ok({ updated: true });
      }
      if (body.action === 'toggle' && body.id) {
        db.prepare(`UPDATE stories SET is_published = CASE WHEN is_published = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(String(body.id));
        audit('toggle', String(body.id));
        return ok({ toggled: true });
      }
      if (body.action === 'delete' && body.id) {
        const exists = db.prepare(`SELECT id FROM stories WHERE id = ?`).get(String(body.id));
        if (!exists) return fail('داستان پیدا نشد.', 404);
        db.prepare(`DELETE FROM stories WHERE id = ?`).run(String(body.id));
        audit('delete', String(body.id));
        return ok({ deleted: true });
      }
    }

    // ─────────────── Pronunciation items ───────────────
    if (body.type === 'pronunciation') {
      if (body.action === 'create' || body.action === 'update') {
        const parsed = pronunciationSchema.safeParse(d);
        if (!parsed.success) return fail(zodErrorFa(parsed.error), 400);
        const p = parsed.data;
        if (body.action === 'create') {
          const id = uniqueId('pron');
          const maxOrder = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) m FROM pronunciation_items`).get() as { m: number }).m;
          db.prepare(
            `INSERT INTO pronunciation_items (id, sound, category, word, ipa, sentence_en, sentence_fa, tip_fa, level, contrast_word, contrast_ipa, sort_order, is_custom)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)`,
          ).run(id, p.sound, p.category, p.word, p.ipa, p.sentenceEn, p.sentenceFa, p.tipFa, p.level, p.contrastWord, p.contrastIpa, maxOrder + 1);
          audit('create', id, { word: p.word });
          return ok({ id });
        }
        if (!body.id) return fail('شناسهٔ آیتم تلفظ لازم است.');
        const exists = db.prepare(`SELECT id FROM pronunciation_items WHERE id = ?`).get(String(body.id));
        if (!exists) return fail('آیتم تلفظ پیدا نشد.', 404);
        db.prepare(
          `UPDATE pronunciation_items SET sound = ?, category = ?, word = ?, ipa = ?, sentence_en = ?, sentence_fa = ?, tip_fa = ?, level = ?, contrast_word = ?, contrast_ipa = ?, is_custom = 1 WHERE id = ?`,
        ).run(p.sound, p.category, p.word, p.ipa, p.sentenceEn, p.sentenceFa, p.tipFa, p.level, p.contrastWord, p.contrastIpa, String(body.id));
        audit('update', String(body.id), { word: p.word });
        return ok({ updated: true });
      }
      if (body.action === 'delete' && body.id) {
        const exists = db.prepare(`SELECT id FROM pronunciation_items WHERE id = ?`).get(String(body.id));
        if (!exists) return fail('آیتم تلفظ پیدا نشد.', 404);
        db.prepare(`DELETE FROM pronunciation_items WHERE id = ?`).run(String(body.id));
        audit('delete', String(body.id));
        return ok({ deleted: true });
      }
    }

    return fail('عملیات پشتیبانی نمی‌شود.');
  },
  { roles: ['admin'] },
);
