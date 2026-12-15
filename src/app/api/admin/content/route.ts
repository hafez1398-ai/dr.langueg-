import { getDb } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';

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
        })),
      });
    }
    if (type === 'grammar') {
      const where = q ? `WHERE lower(title_en) LIKE ? OR title_fa LIKE ?` : '';
      const params = q ? [`%${q}%`, `%${q}%`] : [];
      const rows = db.prepare(`SELECT id, slug, title_en, title_fa, cefr, category, summary_fa FROM grammar_topics ${where} ORDER BY sort_order LIMIT 100`).all(...params) as Array<Record<string, unknown>>;
      return ok({ type, total: rows.length, page: 1, pages: 1, items: rows.map((g) => ({ id: g.id, slug: g.slug, titleEn: g.title_en, titleFa: g.title_fa, cefr: g.cefr, category: g.category, summaryFa: g.summary_fa })) });
    }
    if (type === 'story') {
      const rows = db.prepare(`SELECT id, title_en, title_fa, level, summary_fa, xp, estimated_minutes, is_published FROM stories ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
      return ok({ type, total: rows.length, page: 1, pages: 1, items: rows.map((s) => ({ id: s.id, titleEn: s.title_en, titleFa: s.title_fa, level: s.level, summaryFa: s.summary_fa, xp: s.xp, estimatedMinutes: s.estimated_minutes, isPublished: Boolean(s.is_published) })) });
    }
    if (type === 'pronunciation') {
      const rows = db.prepare(`SELECT id, sound, category, word, ipa, sentence_en, tip_fa, level FROM pronunciation_items ORDER BY sort_order`).all() as Array<Record<string, unknown>>;
      return ok({ type, total: rows.length, page: 1, pages: 1, items: rows });
    }
    return fail('نوع محتوا نامعتبر است.');
  },
  { roles: ['admin'] },
);

interface Body {
  type?: string;
  action?: 'create' | 'update' | 'delete' | 'toggle';
  id?: number | string;
  data?: Record<string, unknown>;
}

/** POST /api/admin/content → create/update/delete vocabulary, grammar, story items */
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

    if (body.type === 'vocab') {
      if (body.action === 'create') {
        const word = String(d.word || '').trim();
        const meaningFa = String(d.meaningFa || '').trim();
        if (!word || !meaningFa) return fail('واژه و معنی فارسی الزامی است.');
        const exists = db.prepare(`SELECT id FROM vocabulary WHERE lower(word) = lower(?)`).get(word);
        if (exists) return fail('این واژه از قبل وجود دارد.');
        const info = db.prepare(
          `INSERT INTO vocabulary (word, ipa, meaning_fa, definition_en, part_of_speech, example_en, example_fa, level, category, image_key, synonyms_json, antonyms_json, family_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ).run(word, String(d.ipa || ''), meaningFa, String(d.definitionEn || ''), String(d.partOfSpeech || 'noun'), String(d.exampleEn || ''), String(d.exampleFa || ''), String(d.level || 'A1'), String(d.category || 'general'), String(d.imageKey || 'sparkles'), JSON.stringify(d.synonyms || []), JSON.stringify(d.antonyms || []), JSON.stringify(d.family || []));
        const newId = Number(info.lastInsertRowid);
        audit('create', String(newId), { word });
        return ok({ id: newId });
      }
      if (body.action === 'update' && body.id) {
        db.prepare(
          `UPDATE vocabulary SET word = ?, ipa = ?, meaning_fa = ?, definition_en = ?, part_of_speech = ?, example_en = ?, example_fa = ?, level = ?, category = ?, image_key = ? WHERE id = ?`,
        ).run(String(d.word || ''), String(d.ipa || ''), String(d.meaningFa || ''), String(d.definitionEn || ''), String(d.partOfSpeech || 'noun'), String(d.exampleEn || ''), String(d.exampleFa || ''), String(d.level || 'A1'), String(d.category || 'general'), String(d.imageKey || 'sparkles'), Number(body.id));
        audit('update', String(body.id), { word: d.word });
        return ok({ updated: true });
      }
      if (body.action === 'delete' && body.id) {
        db.prepare(`DELETE FROM vocabulary WHERE id = ?`).run(Number(body.id));
        audit('delete', String(body.id));
        return ok({ deleted: true });
      }
    }

    if (body.type === 'grammar' && body.action === 'update' && body.id) {
      const explain = typeof d.explanationFa === 'string' && d.explanationFa.trim() ? d.explanationFa : null;
      db.prepare(`UPDATE grammar_topics SET title_en = COALESCE(?, title_en), title_fa = COALESCE(?, title_fa), summary_fa = COALESCE(?, summary_fa), explanation_fa = COALESCE(?, explanation_fa) WHERE id = ?`)
        .run(d.titleEn ?? null, d.titleFa ?? null, d.summaryFa ?? null, explain, Number(body.id));
      audit('update', String(body.id), { titleFa: d.titleFa });
      return ok({ updated: true });
    }

    if (body.type === 'story' && body.action === 'toggle' && body.id) {
      db.prepare(`UPDATE stories SET is_published = CASE WHEN is_published = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(String(body.id));
      audit('toggle', String(body.id));
      return ok({ toggled: true });
    }

    return fail('عملیات پشتیبانی نمی‌شود.');
  },
  { roles: ['admin'] },
);
