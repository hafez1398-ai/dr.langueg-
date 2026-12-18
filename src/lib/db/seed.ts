/* eslint-disable no-console */
import bcrypt from 'bcryptjs';
import { getDb, type DB } from './index';
import { SCHEMA_SQL } from './schema';
import { migrate } from './migrate';
import { VOCABULARY } from '@/content/vocabulary';
import { GRAMMAR_TOPICS } from '@/content/grammar';
import { COURSES, UNITS, LESSONS, buildSections, buildQuizFromLesson } from '@/content/curriculum';
import { STORIES } from '@/content/stories';
import { PRONUNCIATION_ITEMS } from '@/content/pronunciation';
import { PLACEMENT_QUESTIONS } from '@/content/placement';
import { ACHIEVEMENTS, PLANS } from '@/content/gamification';
import { uid } from '@/lib/utils';

/** Seed setup */

export function seedContent(db: DB): void {
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    // ── Courses / units / lessons / sections ──
    // NOTE: seed must be non-destructive on a live database.
    //  - UPSERT (never INSERT OR REPLACE) so FK-cascaded learner progress
    //    (lesson_progress, story_progress, user_achievements, pronunciation_attempts)
    //    is never wiped when a seed row is refreshed.
    //  - Rows created/edited in the admin panel carry is_custom = 1 and are
    //    skipped, so `npm run db:seed` never overwrites platform edits.
    const insCourse = db.prepare(
      `INSERT INTO courses (id, cefr, title_fa, title_en, description_fa, color, icon, sort_order, is_published) VALUES (?,?,?,?,?,?,?,?,1)
       ON CONFLICT(id) DO UPDATE SET cefr=excluded.cefr, title_fa=excluded.title_fa, title_en=excluded.title_en, description_fa=excluded.description_fa,
         color=excluded.color, icon=excluded.icon, sort_order=excluded.sort_order WHERE courses.is_custom = 0`,
    );
    for (const c of COURSES) insCourse.run(c.id, c.cefr, c.titleFa, c.titleEn, c.descriptionFa, c.color, c.icon, c.sortOrder);

    const insUnit = db.prepare(
      `INSERT INTO units (id, course_id, title_fa, title_en, description_fa, icon, sort_order, is_published) VALUES (?,?,?,?,?,?,?,1)
       ON CONFLICT(id) DO UPDATE SET title_fa=excluded.title_fa, title_en=excluded.title_en, description_fa=excluded.description_fa,
         icon=excluded.icon, sort_order=excluded.sort_order WHERE units.is_custom = 0`,
    );
    for (const u of UNITS) insUnit.run(u.id, u.courseId, u.titleFa, u.titleEn, u.descriptionFa, u.icon, u.sortOrder);

    const insLesson = db.prepare(
      `INSERT INTO lessons (id, unit_id, course_id, title_fa, title_en, subtitle_fa, type, cefr, estimated_minutes, xp, sort_order, is_published, tags_json)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)
       ON CONFLICT(id) DO UPDATE SET title_fa=excluded.title_fa, title_en=excluded.title_en, subtitle_fa=excluded.subtitle_fa, type=excluded.type,
         cefr=excluded.cefr, estimated_minutes=excluded.estimated_minutes, xp=excluded.xp, sort_order=excluded.sort_order, tags_json=excluded.tags_json
       WHERE lessons.is_custom = 0`,
    );
    const isCustomLesson = db.prepare(`SELECT is_custom FROM lessons WHERE id = ?`);
    const delSections = db.prepare(`DELETE FROM lesson_sections WHERE lesson_id = ?`);
    const insSection = db.prepare(`INSERT INTO lesson_sections (lesson_id, sort_order, kind, payload_json) VALUES (?,?,?,?)`);
    for (const l of LESSONS) {
      insLesson.run(l.id, l.unitId, l.courseId, l.titleFa, l.titleEn, l.subtitleFa, l.type, l.cefr, l.estimatedMinutes, l.xp, l.sortOrder, JSON.stringify(l.tags));
      // Never rebuild sections whose lesson was rebuilt in the admin panel.
      const row = isCustomLesson.get(l.id) as { is_custom: number } | undefined;
      if (row && Number(row.is_custom) === 1) continue;
      delSections.run(l.id);
      for (const s of buildSections(l)) insSection.run(l.id, s.sortOrder, s.kind, JSON.stringify(s.payload));
    }

    // ── Vocabulary ──
    const insVocab = db.prepare(
      `INSERT INTO vocabulary (word, ipa, meaning_fa, definition_en, part_of_speech, example_en, example_fa, level, category, image_key, synonyms_json, antonyms_json, family_json)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(word) DO UPDATE SET ipa=excluded.ipa, meaning_fa=excluded.meaning_fa, definition_en=excluded.definition_en,
         part_of_speech=excluded.part_of_speech, example_en=excluded.example_en, example_fa=excluded.example_fa, level=excluded.level,
         category=excluded.category, image_key=excluded.image_key, synonyms_json=excluded.synonyms_json, antonyms_json=excluded.antonyms_json, family_json=excluded.family_json
       WHERE vocabulary.is_custom = 0`,
    );
    for (const v of VOCABULARY) {
      insVocab.run(v.word, v.ipa, v.meaningFa, v.definitionEn, v.pos, v.exampleEn, v.exampleFa, v.level, v.category, v.imageKey, JSON.stringify(v.synonyms ?? []), JSON.stringify(v.antonyms ?? []), JSON.stringify(v.family ?? []));
    }

    // ── Grammar topics + derived questions ──
    const insGrammar = db.prepare(
      `INSERT INTO grammar_topics (slug, title_en, title_fa, cefr, category, summary_fa, explanation_fa, rules_json, examples_json, common_errors_json, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(slug) DO UPDATE SET title_en=excluded.title_en, title_fa=excluded.title_fa, cefr=excluded.cefr, category=excluded.category,
         summary_fa=excluded.summary_fa, explanation_fa=excluded.explanation_fa, rules_json=excluded.rules_json, examples_json=excluded.examples_json,
         common_errors_json=excluded.common_errors_json, sort_order=excluded.sort_order WHERE grammar_topics.is_custom = 0`,
    );
    // Question re-seeding must also leave admin-authored questions alone.
    const delGrammarQ = db.prepare(`DELETE FROM questions WHERE source = 'practice' AND is_custom = 0 AND topic_id = (SELECT id FROM grammar_topics WHERE slug = ?)`);
    const getTopicId = db.prepare(`SELECT id FROM grammar_topics WHERE slug = ?`);
    const insQuestion = db.prepare(
      `INSERT INTO questions (kind, skill, cefr, topic_id, prompt, prompt_fa, options_json, answer_json, explanation_fa, audio_text, difficulty, source, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,'practice',?)`,
    );
    GRAMMAR_TOPICS.forEach((g, gi) => {
      insGrammar.run(g.slug, g.titleEn, g.titleFa, g.cefr, g.category, g.summaryFa, g.explanationFa, JSON.stringify(g.rules), JSON.stringify(g.examples), JSON.stringify(g.commonErrors), gi);
      const row = getTopicId.get(g.slug) as { id: number };
      delGrammarQ.run(g.slug);
      g.questions.forEach((q, qi) => {
        insQuestion.run('mcq', 'grammar', g.cefr, row.id, q.prompt, q.promptFa || 'گزینهٔ درست را انتخاب کن', JSON.stringify(q.options), JSON.stringify(q.answer), q.explanationFa, null, 0.5, qi);
      });
    });

    // ── Lesson quiz questions (vocab + listening + grammar) ──
    const delLessonQ = db.prepare(`DELETE FROM questions WHERE source = 'quiz' AND is_custom = 0`);
    delLessonQ.run();
    const insLessonQ = db.prepare(
      `INSERT INTO questions (kind, skill, cefr, prompt, prompt_fa, options_json, answer_json, explanation_fa, audio_text, difficulty, source, lesson_id, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,'quiz',?,?)`,
    );
    for (const l of LESSONS) {
      const qs = buildQuizFromLesson(l);
      qs.forEach((q, i) => {
        insLessonQ.run(q.kind, q.skill, q.cefr, q.prompt, q.promptFa, JSON.stringify(q.options), JSON.stringify(q.answer), q.explanationFa, q.audioText ?? null, 0.5, l.id, i);
      });
    }

    // ── Placement questions ──
    db.prepare(`DELETE FROM questions WHERE source = 'placement' AND is_custom = 0`).run();
    const insPlacement = db.prepare(
      `INSERT INTO questions (kind, skill, cefr, prompt, prompt_fa, options_json, answer_json, explanation_fa, audio_text, difficulty, source, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,'placement',?)`,
    );
    const stageSkill: Record<string, string> = { vocab: 'vocab', grammar: 'grammar', reading: 'reading', listening: 'listening', conversation: 'speaking', pronunciation: 'pronunciation', writing: 'writing' };
    PLACEMENT_QUESTIONS.forEach((q, i) => {
      const options = q.options ?? q.tokens ?? [];
      const answer = q.answer ?? q.options?.[q.answerIndex ?? 0] ?? '';
      insPlacement.run(
        q.kind === 'listen' ? 'listen' : q.kind === 'build' ? 'build' : q.kind === 'speak' ? 'fill' : 'mcq',
        stageSkill[q.stage] || 'vocab', q.cefr, q.prompt, q.promptFa || '', JSON.stringify(options), JSON.stringify(answer), q.explanationFa || '', q.audioText ?? null, 0.5, i,
      );
    });

    // ── Stories ──
    const insStory = db.prepare(
      `INSERT INTO stories (id, title_en, title_fa, level, summary_fa, cover_key, body_json, vocab_json, questions_json, xp, estimated_minutes, sort_order, is_published)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)
       ON CONFLICT(id) DO UPDATE SET title_en=excluded.title_en, title_fa=excluded.title_fa, level=excluded.level, summary_fa=excluded.summary_fa,
         cover_key=excluded.cover_key, body_json=excluded.body_json, vocab_json=excluded.vocab_json, questions_json=excluded.questions_json,
         xp=excluded.xp, estimated_minutes=excluded.estimated_minutes, sort_order=excluded.sort_order WHERE stories.is_custom = 0`,
    );
    for (const s of STORIES) {
      insStory.run(s.id, s.titleEn, s.titleFa, s.level, s.summaryFa, s.coverKey, JSON.stringify(s.paragraphs), JSON.stringify(s.vocab), JSON.stringify(s.questions), s.xp, s.estimatedMinutes, s.sortOrder);
    }

    // ── Pronunciation ──
    const insPron = db.prepare(
      `INSERT INTO pronunciation_items (id, sound, category, word, ipa, sentence_en, sentence_fa, tip_fa, level, contrast_word, contrast_ipa, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET sound=excluded.sound, category=excluded.category, word=excluded.word, ipa=excluded.ipa,
         sentence_en=excluded.sentence_en, sentence_fa=excluded.sentence_fa, tip_fa=excluded.tip_fa, level=excluded.level,
         contrast_word=excluded.contrast_word, contrast_ipa=excluded.contrast_ipa, sort_order=excluded.sort_order
       WHERE pronunciation_items.is_custom = 0`,
    );
    for (const p of PRONUNCIATION_ITEMS) {
      insPron.run(p.id, p.sound, p.category, p.word, p.ipa, p.sentenceEn, p.sentenceFa, p.tipFa, p.level, p.contrastWord ?? null, p.contrastIpa ?? null, p.sortOrder);
    }

    // ── Achievements & plans ──
    // UPSERT (not REPLACE): user_achievements has ON DELETE CASCADE, so a
    // REPLACE would have wiped every learner's unlocked badges on re-seed.
    const insAch = db.prepare(
      `INSERT INTO achievements (id, title_fa, description_fa, icon, xp, condition_kind, condition_value, sort_order) VALUES (?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET title_fa=excluded.title_fa, description_fa=excluded.description_fa, icon=excluded.icon, xp=excluded.xp,
         condition_kind=excluded.condition_kind, condition_value=excluded.condition_value, sort_order=excluded.sort_order`,
    );
    for (const a of ACHIEVEMENTS) insAch.run(a.id, a.titleFa, a.descriptionFa, a.icon, a.xp, a.conditionKind, a.conditionValue, a.sortOrder);

    // Plans are editable in the admin panel — seed only inserts missing plans.
    const insPlan = db.prepare(`INSERT OR IGNORE INTO plans (id, name_fa, price_toman, duration_days, features_json, sort_order) VALUES (?,?,?,?,?,?)`);
    for (const p of PLANS) insPlan.run(p.id, p.nameFa, p.priceToman, p.durationDays, JSON.stringify(p.features), p.sortOrder);

    // ── Settings ──
    const insSetting = db.prepare(`INSERT OR IGNORE INTO settings (key, value_json, updated_at) VALUES (?,?,?)`);
    insSetting.run('site', JSON.stringify({ nameFa: 'LINGUA AI', taglineFa: 'اکوسیستم هوشمند یادگیری انگلیسی', maintenance: false }), now);
    insSetting.run('limits', JSON.stringify({ tutorDailyMessages: 50, conversationDailySessions: 10 }), now);
  });
  tx();
}

export function seedUsers(db: DB): void {
  const count = (db.prepare(`SELECT COUNT(*) c FROM users`).get() as { c: number }).c;
  if (count > 0) return;

  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  const insUser = db.prepare(`INSERT INTO users (email, password_hash, name, role, avatar_color, level, placement_level, plan, xp, streak, longest_streak, last_active_date, daily_goal_minutes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insProfile = db.prepare(`INSERT INTO profiles (user_id, learning_goal, interests, onboarding_completed) VALUES (?,?,?,1)`);

  const admin = insUser.run('admin@lingua.ai', hash('Admin@12345'), 'مدیر سیستم', 'admin', '#4562f0', 'C1', 'C1', 'premium', 1250, 12, 20, new Date().toISOString().slice(0, 10), 20);
  insProfile.run(admin.lastInsertRowid, 'work', 'technology,music');

  const teacher = insUser.run('teacher@lingua.ai', hash('Teacher@12345'), 'مریم رضایی', 'teacher', '#12b98f', 'B2', 'B2', 'pro', 640, 6, 14, new Date().toISOString().slice(0, 10), 15);
  insProfile.run(teacher.lastInsertRowid, 'work', 'teaching,reading');

  const student = insUser.run('student@lingua.ai', hash('Student@12345'), 'علی محمدی', 'student', '#8b5cf6', 'A2', 'A2', 'free', 320, 4, 7, new Date().toISOString().slice(0, 10), 15);
  insProfile.run(student.lastInsertRowid, 'conversation', 'travel,football');

  // Give the demo student some realistic progress so dashboards are meaningful
  const sid = Number(student.lastInsertRowid);
  const today = new Date().toISOString().slice(0, 10);
  const { ensureSkillRows } = require('@/lib/learning/engine') as typeof import('@/lib/learning/engine');
  ensureSkillRows(db, sid);
  const skill = db.prepare(`UPDATE user_skill_levels SET score = ?, level = ? WHERE user_id = ? AND skill = ?`);
  skill.run(46, 'A2', sid, 'vocab');
  skill.run(34, 'A1', sid, 'grammar');
  skill.run(41, 'A2', sid, 'listening');
  skill.run(28, 'A1', sid, 'speaking');
  skill.run(38, 'A1', sid, 'reading');
  skill.run(30, 'A1', sid, 'pronunciation');

  // activity for the last 10 days
  const insAct = db.prepare(`INSERT INTO activity_log (user_id, kind, label_fa, xp, minutes, score, day, created_at) VALUES (?,?,?,?,?,?,?,?)`);
  const kinds: Array<[string, string, number, number]> = [
    ['lesson', 'درس «سلام! من ...»', 20, 7],
    ['review', 'مرور واژگان', 15, 5],
    ['vocab', 'یادگیری واژگان جدید', 12, 6],
    ['pronunciation', 'تمرین تلفظ', 15, 4],
    ['story', 'داستان «گربهٔ گم‌شده»', 25, 5],
    ['conversation', 'مکالمهٔ «خرید کردن»', 25, 7],
  ];
  for (let i = 9; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    if (i === 6) continue; // simulate one missed day
    const k = kinds[i % kinds.length];
    insAct.run(sid, k[0], k[1], k[2], k[3] / 1 + i * 0.2, 80 + i, d, new Date(Date.now() - i * 86400000 + 3600000).toISOString());
  }

  // demo student completed 2 A1 lessons
  const lp = db.prepare(`INSERT OR IGNORE INTO lesson_progress (user_id, lesson_id, status, progress, score, attempts, time_spent_sec, completed_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  lp.run(sid, 'a1-u1-l1', 'completed', 1, 90, 1, 420, new Date(Date.now() - 3 * 86400000).toISOString(), new Date(Date.now() - 3 * 86400000).toISOString());
  lp.run(sid, 'a1-u1-l2', 'completed', 1, 78, 1, 480, new Date(Date.now() - 2 * 86400000).toISOString(), new Date(Date.now() - 2 * 86400000).toISOString());

  // demo vocab cards with various due dates
  const words = db.prepare(`SELECT id FROM vocabulary WHERE level IN ('A1','A2') ORDER BY id LIMIT 30`).all() as Array<{ id: number }>;
  const insUV = db.prepare(`INSERT OR IGNORE INTO user_vocabulary (user_id, vocab_id, status, ease, interval_days, repetitions, lapses, due_at, last_reviewed_at, correct_count, wrong_count, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  words.forEach((w, i) => {
    const status = i % 5 === 0 ? 'mastered' : i % 2 === 0 ? 'review' : 'learning';
    const dueOffsetDays = i < 8 ? -1 : i < 14 ? 0 : 2 + (i % 5);
    const due = new Date(Date.now() + dueOffsetDays * 86400000).toISOString();
    insUV.run(sid, w.id, status, status === 'mastered' ? 2.6 : 2.3, status === 'mastered' ? 30 : 3 + (i % 6), status === 'mastered' ? 5 : 2, i % 7 === 0 ? 1 : 0, due, new Date(Date.now() - 86400000 * (i % 4)).toISOString(), 3 + (i % 3), i % 3, new Date(Date.now() - 86400000 * 12).toISOString());
  });

  // demo user level rows for admin/teacher (so analytics are non-empty)
  ensureSkillRows(db, Number(admin.lastInsertRowid));
  ensureSkillRows(db, Number(teacher.lastInsertRowid));

  // demo error patterns for the student
  const insErr = db.prepare(`INSERT OR IGNORE INTO error_patterns (user_id, code, title_fa, count, last_example, explanation_fa, updated_at) VALUES (?,?,?,?,?,?,?)`);
  insErr.run(sid, 'third-person-s', 'فراموشی s سوم‌شخص مفرد', 4, 'He go to school.', 'در زمان حال ساده، اگر فاعل he/she/it باشد فعل باید -s یا -es بگیرد.', new Date().toISOString());
  insErr.run(sid, 'missing-article', 'حذف حرف تعریف a/an/the', 2, 'I have book.', 'پیش از اسم مفرد قابل شمارش باید a یا an بیاید.', new Date().toISOString());

  // demo class + assignment (teacher)
  const cls = db.prepare(`INSERT INTO classes (name, description, level, teacher_id, invite_code) VALUES (?,?,?,?,?)`).run('انگلیسی عمومی — ترم پاییز', 'کلاس مکالمه و گرامر سطح A2', 'A2', Number(teacher.lastInsertRowid), 'LINGUA-A2-2026');
  db.prepare(`INSERT INTO class_members (class_id, user_id) VALUES (?, ?)`).run(cls.lastInsertRowid, sid);
  const due = new Date(Date.now() + 4 * 86400000).toISOString();
  const asg = db.prepare(`INSERT INTO assignments (class_id, lesson_id, title, description, due_date) VALUES (?,?,?,?,?)`).run(cls.lastInsertRowid, 'a1-u2-l1', 'درس غذا و نوشیدنی', 'درس «غذا و نوشیدنی» را کامل کنید و واژه‌های جدید را در بخش واژگان مرور کنید.', due);
  db.prepare(`INSERT INTO assignment_submissions (assignment_id, user_id, status) VALUES (?, ?, 'pending')`).run(asg.lastInsertRowid, sid);

  // notifications
  const insNotif = db.prepare(`INSERT INTO notifications (user_id, title_fa, body_fa, kind) VALUES (?,?,?,?)`);
  insNotif.run(sid, 'به LINGUA AI خوش آمدی! 👋', 'با آزمون تعیین سطح شروع کن تا مسیر اختصاصی‌ات ساخته شود.', 'system');
  insNotif.run(sid, 'برنامهٔ امروزت آماده است', 'مرور واژگان + درس جدید + تمرین تلفظ.', 'plan');

  // one completed conversation session for the demo student
  const convId = uid('conv_');
  db.prepare(`INSERT INTO conversation_sessions (id, user_id, scenario_id, persona_id, status, turns, score, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?)`).run(
    convId, sid, 'shopping', 'default', 'completed', 8, 82, new Date(Date.now() - 86400000).toISOString(), new Date(Date.now() - 86400000 + 600000).toISOString(),
  );
  db.prepare(`INSERT INTO conversation_messages (session_id, role, content, translation_fa) VALUES (?,?,?,?)`).run(convId, 'assistant', 'Hello! Welcome to our shop. Can I help you?', 'سلام! به فروشگاه ما خوش آمدی. می‌تونم کمکت کنم؟');
  db.prepare(`INSERT INTO conversation_messages (session_id, role, content) VALUES (?,?,?)`).run(convId, 'user', "I'm looking for a blue jacket.");
  db.prepare(`INSERT INTO conversation_messages (session_id, role, content, translation_fa) VALUES (?,?,?,?)`).run(convId, 'assistant', 'Great choice! What size do you wear?', 'انتخاب عالی! چه سایزی می‌پوشی؟');

  // a couple of grammar rows
  const insUG = db.prepare(`INSERT OR IGNORE INTO user_grammar (user_id, topic_id, mastery, attempts, correct, status, last_practiced_at) VALUES (?,?,?,?,?,?,?)`);
  const topics = db.prepare(`SELECT id FROM grammar_topics WHERE cefr IN ('A1','A2') ORDER BY sort_order LIMIT 6`).all() as Array<{ id: number }>;
  topics.forEach((t, i) => insUG.run(sid, t.id, 30 + i * 8, 6, 4, 'learning', new Date(Date.now() - 86400000 * i).toISOString()));

  // a couple of pronunciation attempts
  const pron = db.prepare(`SELECT id FROM pronunciation_items ORDER BY sort_order LIMIT 5`).all() as Array<{ id: string }>;
  const insPa = db.prepare(`INSERT INTO pronunciation_attempts (user_id, item_id, score, transcript) VALUES (?,?,?,?)`);
  const insUp = db.prepare(`INSERT OR IGNORE INTO user_pronunciation (user_id, item_id, best_score, attempts, updated_at) VALUES (?,?,?,?,?)`);
  pron.forEach((p, i) => {
    insPa.run(sid, p.id, 60 + i * 7, 'sample');
    insUp.run(sid, p.id, 60 + i * 7, 1, new Date().toISOString());
  });
}

export function seed(): void {
  const db = getDb();
  db.exec(SCHEMA_SQL);
  // Apply pending migrations first: seedContent relies on the is_custom
  // columns added by migration v2 to leave admin-edited content untouched.
  try {
    migrate(db, { quiet: true });
  } catch {
    /* getDb already runs migrations once per process; ignore repeats */
  }
  seedContent(db);
  seedUsers(db);
  console.log(`✔ seeded: ${COURSES.length} courses, ${UNITS.length} units, ${LESSONS.length} lessons, ${VOCABULARY.length} words, ${GRAMMAR_TOPICS.length} grammar topics, ${STORIES.length} stories, ${PRONUNCIATION_ITEMS.length} pronunciation items`);
}

if (require.main === module) {
  seed();
}
