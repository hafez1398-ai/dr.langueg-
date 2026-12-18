/**
 * LINGUA AI — Database schema (SQLite / better-sqlite3)
 * The schema is intentionally written in portable SQL so it can be migrated to
 * PostgreSQL with minimal changes (TEXT ids, ISO timestamps, JSON as TEXT).
 */
export const SCHEMA_SQL = /* sql */ `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ─────────────────────────────  Users & auth  ─────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',         -- student | teacher | admin
  avatar_color TEXT NOT NULL DEFAULT '#4562f0',
  level TEXT NOT NULL DEFAULT 'A1',             -- current CEFR level
  placement_level TEXT,                          -- level measured by placement test
  status TEXT NOT NULL DEFAULT 'active',         -- active | suspended
  plan TEXT NOT NULL DEFAULT 'free',             -- free | pro | premium
  plan_expires_at TEXT,
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT,
  daily_goal_minutes INTEGER NOT NULL DEFAULT 15,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  native_language TEXT NOT NULL DEFAULT 'fa',
  learning_goal TEXT,                            -- conversation | travel | work | exam | academic
  interests TEXT,                                -- comma separated
  occupation TEXT,
  weekly_hours INTEGER NOT NULL DEFAULT 3,
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  settings_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS user_skill_levels (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill TEXT NOT NULL,                           -- vocab | grammar | listening | speaking | reading | pronunciation
  score REAL NOT NULL DEFAULT 0,                 -- 0..100 mastery score
  level TEXT NOT NULL DEFAULT 'A1',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, skill)
);

-- ─────────────────────────────  Courses  ─────────────────────────────
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,                           -- a1 | a2 | b1 | b2 | c1 | c2
  cefr TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#4562f0',
  icon TEXT NOT NULL DEFAULT 'sparkles',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'book-open',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_units_course ON units(course_id);

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  subtitle_fa TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'visual',           -- visual | grammar | listening | speaking | review | story
  cefr TEXT NOT NULL DEFAULT 'A1',
  estimated_minutes INTEGER NOT NULL DEFAULT 8,
  xp INTEGER NOT NULL DEFAULT 20,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  tags_json TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_lessons_unit ON lessons(unit_id);

CREATE TABLE IF NOT EXISTS lesson_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL,                            -- vocab_card | image_choose | listen_choose | build_sentence | fill_blank | speak | match | dialogue | grammar_note | info
  payload_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sections_lesson ON lesson_sections(lesson_id);

-- ─────────────────────────────  Vocabulary  ─────────────────────────────
CREATE TABLE IF NOT EXISTS vocabulary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL UNIQUE,
  ipa TEXT NOT NULL DEFAULT '',
  meaning_fa TEXT NOT NULL,
  definition_en TEXT NOT NULL DEFAULT '',
  part_of_speech TEXT NOT NULL DEFAULT 'noun',
  example_en TEXT NOT NULL DEFAULT '',
  example_fa TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'A1',
  category TEXT NOT NULL DEFAULT 'general',
  image_key TEXT NOT NULL DEFAULT 'sparkles',
  audio_url TEXT,
  synonyms_json TEXT NOT NULL DEFAULT '[]',
  antonyms_json TEXT NOT NULL DEFAULT '[]',
  family_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_vocab_level ON vocabulary(level);
CREATE INDEX IF NOT EXISTS idx_vocab_category ON vocabulary(category);

CREATE TABLE IF NOT EXISTS user_vocabulary (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'learning',       -- learning | review | mastered
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days REAL NOT NULL DEFAULT 0,
  repetitions INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_reviewed_at TEXT,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, vocab_id)
);
CREATE INDEX IF NOT EXISTS idx_uservocab_due ON user_vocabulary(user_id, due_at);

-- ─────────────────────────────  Grammar  ─────────────────────────────
CREATE TABLE IF NOT EXISTS grammar_topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  cefr TEXT NOT NULL DEFAULT 'A1',
  category TEXT NOT NULL DEFAULT 'tenses',
  summary_fa TEXT NOT NULL DEFAULT '',
  explanation_fa TEXT NOT NULL DEFAULT '',
  rules_json TEXT NOT NULL DEFAULT '[]',
  examples_json TEXT NOT NULL DEFAULT '[]',
  common_errors_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_grammar (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id INTEGER NOT NULL REFERENCES grammar_topics(id) ON DELETE CASCADE,
  mastery REAL NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'learning',       -- learning | review | mastered
  last_practiced_at TEXT,
  PRIMARY KEY (user_id, topic_id)
);

-- ─────────────────────────────  Questions & attempts  ─────────────────────────────
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'mcq',              -- mcq | build | fill | listen | truefalse
  skill TEXT NOT NULL DEFAULT 'vocab',           -- vocab | grammar | listening | reading | writing | pronunciation
  cefr TEXT NOT NULL DEFAULT 'A1',
  topic_id INTEGER REFERENCES grammar_topics(id) ON DELETE SET NULL,
  vocab_id INTEGER REFERENCES vocabulary(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL,
  prompt_fa TEXT NOT NULL DEFAULT '',
  options_json TEXT NOT NULL DEFAULT '[]',
  answer_json TEXT NOT NULL DEFAULT 'null',
  explanation_fa TEXT NOT NULL DEFAULT '',
  audio_text TEXT,
  difficulty REAL NOT NULL DEFAULT 0.5,
  source TEXT NOT NULL DEFAULT 'practice',       -- placement | practice | quiz | lesson
  lesson_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source, skill);

CREATE TABLE IF NOT EXISTS question_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id INTEGER REFERENCES questions(id) ON DELETE SET NULL,
  context TEXT NOT NULL DEFAULT 'practice',
  correct INTEGER NOT NULL DEFAULT 0,
  response_text TEXT,
  time_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_qattempts_user ON question_attempts(user_id, created_at);

-- ─────────────────────────────  Placement  ─────────────────────────────
CREATE TABLE IF NOT EXISTS placement_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress',
  current_step INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 0,
  answers_json TEXT NOT NULL DEFAULT '[]',
  result_level TEXT,
  result_json TEXT,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);

-- ─────────────────────────────  Lesson progress  ─────────────────────────────
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress',    -- in_progress | completed
  progress REAL NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 1,
  time_spent_sec INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, lesson_id)
);

-- ─────────────────────────────  Conversations  ─────────────────────────────
CREATE TABLE IF NOT EXISTS conversation_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scenario_id TEXT NOT NULL,
  persona_id TEXT NOT NULL DEFAULT 'default',
  status TEXT NOT NULL DEFAULT 'active',         -- active | completed
  turns INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  feedback_json TEXT,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES conversation_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,                            -- user | assistant
  content TEXT NOT NULL,
  translation_fa TEXT,
  corrections_json TEXT NOT NULL DEFAULT '[]',
  feedback_fa TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_convmsg_session ON conversation_messages(session_id);

-- ─────────────────────────────  Stories  ─────────────────────────────
CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'A1',
  summary_fa TEXT NOT NULL DEFAULT '',
  cover_key TEXT NOT NULL DEFAULT 'book',
  body_json TEXT NOT NULL DEFAULT '[]',
  vocab_json TEXT NOT NULL DEFAULT '[]',
  questions_json TEXT NOT NULL DEFAULT '[]',
  xp INTEGER NOT NULL DEFAULT 30,
  estimated_minutes INTEGER NOT NULL DEFAULT 6,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS story_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress',
  progress REAL NOT NULL DEFAULT 0,
  quiz_score REAL NOT NULL DEFAULT 0,
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, story_id)
);

-- ─────────────────────────────  Pronunciation  ─────────────────────────────
CREATE TABLE IF NOT EXISTS pronunciation_items (
  id TEXT PRIMARY KEY,
  sound TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'consonant',
  word TEXT NOT NULL,
  ipa TEXT NOT NULL DEFAULT '',
  sentence_en TEXT NOT NULL DEFAULT '',
  sentence_fa TEXT NOT NULL DEFAULT '',
  tip_fa TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'A1',
  contrast_word TEXT,
  contrast_ipa TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pronunciation_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES pronunciation_items(id) ON DELETE CASCADE,
  score REAL NOT NULL DEFAULT 0,
  transcript TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS user_pronunciation (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES pronunciation_items(id) ON DELETE CASCADE,
  best_score REAL NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, item_id)
);

-- ─────────────────────────────  AI tutor  ─────────────────────────────
CREATE TABLE IF NOT EXISTS tutor_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'گفتگو با معلم هوشمند',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS tutor_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES tutor_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,                            -- user | assistant
  content TEXT NOT NULL,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ai_usage_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  purpose TEXT NOT NULL,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  success INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- ─────────────────────────────  Activity & gamification  ─────────────────────────────
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                            -- lesson | vocab | review | conversation | pronunciation | story | quiz | placement | tutor | goal
  ref_id TEXT,
  label_fa TEXT NOT NULL DEFAULT '',
  xp INTEGER NOT NULL DEFAULT 0,
  minutes REAL NOT NULL DEFAULT 0,
  score REAL,
  day TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_activity_user_day ON activity_log(user_id, day);

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'award',
  xp INTEGER NOT NULL DEFAULT 20,
  condition_kind TEXT NOT NULL,
  condition_value INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS daily_plans (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  items_json TEXT NOT NULL DEFAULT '[]',
  completed_json TEXT NOT NULL DEFAULT '[]',
  generated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS error_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,                            -- e.g. missing-article, third-person-s
  title_fa TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  last_example TEXT,
  explanation_fa TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(user_id, code)
);

-- ─────────────────────────────  Classes & assignments (teacher)  ─────────────────────────────
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'A1',
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  invite_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS class_members (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (class_id, user_id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  lesson_id TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS assignment_submissions (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',        -- pending | completed
  score REAL,
  completed_at TEXT,
  PRIMARY KEY (assignment_id, user_id)
);

-- ─────────────────────────────  Plans, settings, notifications, audit  ─────────────────────────────
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name_fa TEXT NOT NULL,
  price_toman INTEGER NOT NULL DEFAULT 0,
  duration_days INTEGER NOT NULL DEFAULT 30,
  features_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL,
  body_fa TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'system',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- ─────────────────────────────  Server-authoritative grading  ─────────────────────────────
-- A practice session freezes the exact questions that were served, so the
-- completion score is computed from stored answers rather than client claims.
CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill TEXT NOT NULL DEFAULT 'mixed',
  question_ids_json TEXT NOT NULL DEFAULT '[]',
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT,
  score REAL,
  result_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user ON practice_sessions(user_id, started_at);

CREATE TABLE IF NOT EXISTS practice_answers (
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL,
  answer_index INTEGER NOT NULL DEFAULT -1,
  correct INTEGER NOT NULL DEFAULT 0,
  time_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (session_id, question_id)
);

-- Vocabulary review cards are graded from the exact option list that was shown
-- (signed receipt), so "correct" is decided by the server, not the client.
CREATE TABLE IF NOT EXISTS review_receipts (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vocab_id INTEGER NOT NULL,
  answer_index INTEGER NOT NULL,
  option_count INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  used_at TEXT
);

-- A lesson attempt holds every graded answer submitted during one pass through
-- the lesson. POST /complete derives the score from these stored answers.
CREATE TABLE IF NOT EXISTS lesson_attempts (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  answers_json TEXT NOT NULL DEFAULT '[]',
  grade_json TEXT,
  result_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT,
  score REAL
);
CREATE INDEX IF NOT EXISTS idx_lesson_attempts_user ON lesson_attempts(user_id, lesson_id);
`;
