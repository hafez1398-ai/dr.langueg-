'use strict';
/*
 * LINGUA AI — read-only SQLite probe.
 * Opens the database with { readonly: true, fileMustExist: true }.
 * Emits a single JSON line. Never selects password_hash / tokens.
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const root = path.resolve(process.argv[2] || process.cwd());
const dbPath = process.argv[3] ? String(process.argv[3]) : path.join(root, '.data', 'lingua.db');
const out = { ok: true, dbPath: dbPath, exists: false };

try {
  out.exists = fs.existsSync(dbPath);
  if (!out.exists) { console.log(JSON.stringify(out)); process.exit(0); }

  // file sizes (including WAL sidecar — important for backup guidance)
  function sizeOf(p) { try { return fs.statSync(p).size; } catch (e) { return 0; } }
  const dbSize = sizeOf(dbPath); const walSize = sizeOf(dbPath + '-wal'); const shmSize = sizeOf(dbPath + '-shm');
  out.sizes = { db: dbSize, wal: walSize, shm: shmSize, walSharePct: dbSize ? Math.round((walSize / (dbSize + walSize)) * 100) : 0 };
  const hdr = Buffer.alloc(16);
  try { const fd = fs.openSync(dbPath, 'r'); fs.readSync(fd, hdr, 0, 16, 0); fs.closeSync(fd); } catch (e) {}
  out.sqliteHeaderOk = hdr.slice(0, 15).toString('latin1') === 'SQLite format 3';

  const req = createRequire(path.join(root, 'package.json'));
  const Database = req('better-sqlite3');
  const db = new Database(dbPath, { readonly: true, fileMustExist: true, timeout: 4000 });

  try { out.integrity = String(db.pragma('integrity_check', { simple: true })); } catch (e) { out.integrity = 'ERR ' + String(e.message).slice(0, 120); }
  try { out.fkIssues = db.pragma('foreign_key_check').length; } catch (e) { out.fkIssues = -1; }
  try { out.userVersion = Number(db.pragma('user_version', { simple: true }) || 0); } catch (e) { out.userVersion = -1; }
  try { out.journalMode = String(db.pragma('journal_mode', { simple: true })); } catch (e) { out.journalMode = null; }
  try { out.pageSize = Number(db.pragma('page_size', { simple: true }) || 0); } catch (e) { out.pageSize = 0; }

  const hasTable = (name) => {
    try { return !!db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name = ?").get(name); } catch (e) { return false; }
  };
  let tables = [];
  try { tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(function (r) { return r.name; }); } catch (e) {}
  out.tableCount = tables.length;
  out.tableNames = tables;
  const indexCount = (function () { try { return db.prepare("SELECT COUNT(*) c FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'").get().c; } catch (e) { return 0; } })();
  out.indexCount = indexCount;

  const one = (sql, params) => { try { return db.prepare(sql).get.apply(db.prepare(sql), params || []); } catch (e) { return null; } };
  const countOf = (sql, params) => { try { const st = db.prepare(sql); const r = st.get.apply(st, params || []); return r ? Number(r.c) : 0; } catch (e) { return -1; } };

  const counts = {};
  for (const t of ['users','profiles','user_skill_levels','courses','units','lessons','lesson_sections','vocabulary','user_vocabulary','grammar_topics','user_grammar','questions','question_attempts','placement_sessions','lesson_progress','lesson_attempts','practice_sessions','practice_answers','review_receipts','conversation_sessions','conversation_messages','stories','story_progress','pronunciation_items','pronunciation_attempts','user_pronunciation','tutor_sessions','tutor_messages','ai_usage_log','activity_log','achievements','user_achievements','daily_plans','error_patterns','classes','class_members','assignments','assignment_submissions','plans','settings','notifications','audit_log']) {
    if (hasTable(t)) counts[t] = countOf('SELECT COUNT(*) c FROM ' + t); else counts[t] = null;
  }
  out.counts = counts;

  // users (no secrets!)
  try {
    const users = db.prepare("SELECT id, role, status, plan, level, placement_level, xp, streak, created_at, last_active_date, CASE WHEN password_hash IS NOT NULL AND length(password_hash) > 0 THEN 1 ELSE 0 END AS has_pw FROM users ORDER BY id").all();
    out.users = {
      total: users.length,
      byRole: (function () { const m = {}; for (const u of users) m[u.role] = (m[u.role] || 0) + 1; return m; })(),
      byStatus: (function () { const m = {}; for (const u of users) m[u.status] = (m[u.status] || 0) + 1; return m; })(),
      byPlan: (function () { const m = {}; for (const u of users) m[u.plan] = (m[u.plan] || 0) + 1; return m; })(),
      withoutPlacement: users.filter(function (u) { return !u.placement_level; }).length,
      rows: users.map(function (u) { return { id: u.id, role: u.role, status: u.status, plan: u.plan, level: u.level, placementLevel: u.placement_level || null, xp: u.xp, streak: u.streak, hasPassword: !!u.has_pw, lastActive: u.last_active_date, created: String(u.created_at || '').slice(0, 10) }; })
    };
    out.users.withPlacement = countOf('SELECT COUNT(*) c FROM users WHERE placement_level IS NOT NULL');
  } catch (e) { out.users = { error: String(e.message).slice(0, 150) }; }

  // active/inactive users
  try {
    out.activity = {
      usersWithActivityRows: countOf('SELECT COUNT(DISTINCT user_id) c FROM activity_log'),
      usersWithLessonProgress: countOf('SELECT COUNT(DISTINCT user_id) c FROM lesson_progress'),
      usersWithConversations: countOf('SELECT COUNT(DISTINCT user_id) c FROM conversation_sessions'),
      usersWithPractice: countOf('SELECT COUNT(DISTINCT user_id) c FROM practice_sessions'),
      usersWithTutor: countOf('SELECT COUNT(DISTINCT user_id) c FROM tutor_sessions'),
      usersWithNotifications: countOf('SELECT COUNT(DISTINCT user_id) c FROM notifications')
    };
  } catch (e) {}

  // content by level
  try {
    const ls = db.prepare("SELECT cefr, COUNT(*) c FROM lessons GROUP BY cefr ORDER BY cefr").all();
    const vs = db.prepare("SELECT level, COUNT(*) c FROM vocabulary GROUP BY level ORDER BY level").all();
    const gs = db.prepare("SELECT cefr, COUNT(*) c FROM grammar_topics GROUP BY cefr ORDER BY cefr").all();
    const ss = db.prepare("SELECT level, COUNT(*) c FROM stories GROUP BY level ORDER BY level").all();
    const sk = db.prepare("SELECT kind, COUNT(*) c FROM lesson_sections GROUP BY kind ORDER BY c DESC").all();
    const qt = db.prepare("SELECT source, skill, COUNT(*) c FROM questions GROUP BY source, skill").all();
    const published = {};
    try { published.lessonsPublished = countOf('SELECT COUNT(*) c FROM lessons WHERE is_published = 1'); published.lessonsTotal = countOf('SELECT COUNT(*) c FROM lessons'); } catch (e) {}
    try { published.coursesPublished = countOf('SELECT COUNT(*) c FROM courses WHERE is_published = 1'); } catch (e) {}
    const lev = (arr, k) => { const m = {}; for (const r of arr) m[r[k]] = r.c; return m; };
    out.content = { lessonsByCefr: lev(ls, 'cefr'), vocabByLevel: lev(vs, 'level'), grammarByCefr: lev(gs, 'cefr'), storiesByLevel: lev(ss, 'level'), sectionsByKind: lev(sk, 'kind'), questionsBySourceSkill: qt.map(function (q) { return { source: q.source, skill: q.skill, count: q.c }; }), published: published };
  } catch (e) { out.content = { error: String(e.message).slice(0, 150) }; }

  // integrity of relationships / orphan checks
  const orphans = {};
  try { orphans.usersWithoutProfile = countOf('SELECT COUNT(*) c FROM users u WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = u.id)'); } catch (e) {}
  try { orphans.usersWithoutSkillRows = countOf('SELECT COUNT(*) c FROM users u WHERE NOT EXISTS (SELECT 1 FROM user_skill_levels s WHERE s.user_id = u.id)'); } catch (e) {}
  try { orphans.lessonsWithoutSections = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM lesson_sections s WHERE s.lesson_id = l.id)'); } catch (e) {}
  try { orphans.lessonsWithoutUnit = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM units u WHERE u.id = l.unit_id)'); } catch (e) {}
  try { orphans.lessonsWithoutCourse = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM courses c WHERE c.id = l.course_id)'); } catch (e) {}
  try { orphans.sectionsWithoutLesson = countOf('SELECT COUNT(*) c FROM lesson_sections s WHERE NOT EXISTS (SELECT 1 FROM lessons l WHERE l.id = s.lesson_id)'); } catch (e) {}
  try { orphans.quizWithoutOptions = countOf("SELECT COUNT(*) c FROM questions WHERE is_active = 1 AND kind = 'mcq' AND (options_json IS NULL OR options_json = '[]' OR options_json = '')"); } catch (e) {}
  try { orphans.storyProgressRows = countOf('SELECT COUNT(*) c FROM story_progress'); } catch (e) {}
  out.orphans = orphans;

  // stuck / stale rows
  const stuck = {};
  try { stuck.activeConversationsZeroTurns = countOf("SELECT COUNT(*) c FROM conversation_sessions WHERE status = 'active' AND COALESCE(turns,0) = 0"); } catch (e) {}
  try { stuck.activeConversationsTotal = countOf("SELECT COUNT(*) c FROM conversation_sessions WHERE status = 'active'"); } catch (e) {}
  try { stuck.inProgressPlacements = countOf("SELECT COUNT(*) c FROM placement_sessions WHERE status = 'in_progress'"); } catch (e) {}
  try { stuck.incompleteLessonAttempts = countOf("SELECT COUNT(*) c FROM lesson_attempts WHERE completed_at IS NULL"); } catch (e) {}
  try { stuck.oldIncompleteLessonAttempts = countOf("SELECT COUNT(*) c FROM lesson_attempts WHERE completed_at IS NULL AND created_at < datetime('now', '-1 day')"); } catch (e) {}
  try { stuck.staleReviewReceipts = countOf("SELECT COUNT(*) c FROM review_receipts WHERE used_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 hours')"); } catch (e) {}
  out.stuck = stuck;

  // AI usage
  try {
    const ai = db.prepare("SELECT provider, purpose, COUNT(*) c, COALESCE(SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END),0) fails FROM ai_usage_log GROUP BY provider, purpose ORDER BY c DESC").all();
    out.aiUsage = { groups: ai.map(function (r) { return { provider: r.provider, purpose: r.purpose, count: r.c, failures: r.fails }; }), externalEverUsed: ai.some(function (r) { return String(r.provider).toLowerCase() !== 'local'; }) };
  } catch (e) { out.aiUsage = { error: String(e.message).slice(0, 150) }; }

  // settings (keys only, plus feature/limit booleans — never secret values)
  try {
    const st = db.prepare("SELECT key, length(value_json) AS len, updated_at FROM settings ORDER BY key").all();
    out.settings = { keys: st.map(function (r) { return r.key; }), updatedAt: st.map(function (r) { return { key: r.key, updated: String(r.updated_at || '').slice(0, 16) }; }) };
    for (const key of ['features', 'limits']) {
      try {
        const row = db.prepare("SELECT value_json FROM settings WHERE key = ?").get(key);
        if (row) { const j = JSON.parse(row.value_json); const flags = {}; for (const k of Object.keys(j)) { flags[k] = typeof j[k] === 'boolean' ? j[k] : (typeof j[k] === 'number' ? j[k] : typeof j[k]); } out.settings[key] = flags; }
      } catch (e2) {}
    }
    try {
      const site = db.prepare("SELECT value_json FROM settings WHERE key = 'site'").get();
      if (site) { const j = JSON.parse(site.value_json); out.settings.site = { maintenanceMode: j.maintenanceMode === true, hasAnnouncement: !!j.announcementFa, titleFa: typeof j.titleFa === 'string' ? j.titleFa : null }; }
    } catch (e3) {}
  } catch (e) { out.settings = {}; }

  // recent errors? (activity kinds)
  try {
    const kinds = db.prepare("SELECT kind, COUNT(*) c FROM activity_log GROUP BY kind ORDER BY c DESC").all();
    out.activityKinds = kinds.map(function (r) { return { kind: r.kind, count: r.c }; });
  } catch (e) {}
  try {
    const errs = db.prepare("SELECT code, SUM(count) total FROM error_patterns GROUP BY code ORDER BY total DESC LIMIT 10").all();
    out.errorPatterns = errs.map(function (r) { return { code: r.code, count: r.total }; });
  } catch (e) {}
  try {
    const sc = db.prepare("SELECT status, COUNT(*) c FROM conversation_sessions GROUP BY status").all();
    out.conversationStatuses = sc.map(function (r) { return { status: r.status, count: r.c }; });
  } catch (e) {}
  try {
    const lp = db.prepare("SELECT lesson_id, status, score FROM lesson_progress ORDER BY rowid DESC LIMIT 10").all();
    out.lessonProgressRecent = lp.map(function (r) { return { lessonId: r.lesson_id, status: r.status, score: r.score }; });
  } catch (e) {}
  try {
    const ps = db.prepare("SELECT result_level, COUNT(*) c FROM placement_sessions GROUP BY result_level").all();
    out.placementResults = ps.map(function (r) { return { level: r.result_level, count: r.c }; });
  } catch (e) {}
  // trigger / view count (informational)
  try { out.views = countOf("SELECT COUNT(*) c FROM sqlite_master WHERE type = 'view'"); } catch (e) {}
  // tables without indexes (heuristic: tables referenced often but lacking any index other than implicit)
  try {
    const idx = db.prepare("SELECT tbl_name, COUNT(*) c FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' GROUP BY tbl_name").all();
    out.indexesByTable = idx.map(function (r) { return { table: r.tbl_name, indexes: r.c }; });
  } catch (e) {}

  // feature-per-table sanity: expected tables missing?
  const expected = ['users','profiles','courses','units','lessons','lesson_sections','vocabulary','user_vocabulary','grammar_topics','questions','lesson_attempts','practice_sessions','practice_answers','review_receipts','conversation_sessions','conversation_messages','stories','story_progress','pronunciation_items','pronunciation_attempts','tutor_sessions','tutor_messages','ai_usage_log','activity_log','achievements','user_achievements','daily_plans','error_patterns','classes','class_members','assignments','assignment_submissions','plans','settings','notifications','audit_log','placement_sessions','lesson_progress','question_attempts','user_skill_levels','user_grammar','user_pronunciation'];
  out.missingTables = expected.filter(function (t) { return tables.indexOf(t) === -1; });


  // vocabulary audio_url usage
  try { out.vocabWithAudio = countOf('SELECT COUNT(*) c FROM vocabulary WHERE audio_url IS NOT NULL AND audio_url != \'\''); } catch (e) { out.vocabWithAudio = -1; }
  // reading questions available for practice/quiz
  try { out.practiceReadingQuestions = countOf("SELECT COUNT(*) c FROM questions WHERE is_active = 1 AND source IN ('practice','quiz') AND skill = 'reading'"); } catch (e) { out.practiceReadingQuestions = -1; }
  // demo accounts still using documented default passwords? (booleans only — never values)
  try {
    const seedText = fs.readFileSync(path.join(root, 'src', 'lib', 'db', 'seed.ts'), 'utf8');
    const bcrypt = req('bcryptjs');
    const re = /insUser\.run\(\s*'([^']+)'\s*,\s*hash\(\s*'([^']+)'\s*\)/g;
    let m; const demo = [];
    while ((m = re.exec(seedText)) !== null) {
      const email = m[1]; const pw = m[2];
      try {
        const row = db.prepare('SELECT id, role, password_hash FROM users WHERE lower(email) = lower(?)').get(email);
        if (row && row.password_hash) {
          const stillDefault = bcrypt.compareSync(pw, String(row.password_hash));
          demo.push({ role: row.role, stillDefault: !!stillDefault });
        }
      } catch (e2) {}
    }
    out.demoAccounts = { found: demo.length, stillDefaultCount: demo.filter(function (d) { return d.stillDefault; }).length, rolesStillDefault: demo.filter(function (d) { return d.stillDefault; }).map(function (d) { return d.role; }) };
  } catch (e) { out.demoAccounts = { error: String(e.message).slice(0, 120) }; }
  // table row counts vs. expectations (empty user-data tables are informational)
  out.emptyDataTables = Object.keys(counts).filter(function (k) { return counts[k] === 0; });

  db.close();
  console.log(JSON.stringify(out));
} catch (err) {
  console.log(JSON.stringify({ ok: false, error: String(err && err.message || err).slice(0, 400) }));
}
