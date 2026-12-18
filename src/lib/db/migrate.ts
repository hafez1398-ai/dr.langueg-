/* eslint-disable no-console */
import { getDb, type DB } from './index';
import { SCHEMA_SQL } from './schema';

/**
 * Simple versioned migrations on top of the idempotent CREATE IF NOT EXISTS
 * schema. `PRAGMA user_version` records how far a database has been migrated,
 * so additive changes (new tables, backfills) can be applied to existing
 * production databases without touching live data.
 *
 * To add a migration: append an entry with the next version number. Each step
 * must be safe to run once and never drop user data.
 */
interface Migration {
  version: number;
  name: string;
  up: (db: DB) => void;
}

function columnExists(db: DB, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === column);
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'server-authoritative grading tables',
    up: (db) => {
      // Tables are created by SCHEMA_SQL (CREATE IF NOT EXISTS); this step only
      // documents the version bump and guarantees the tables exist.
      db.exec(SCHEMA_SQL);
    },
  },
  {
    version: 2,
    name: 'content ownership flags (admin-created vs seeded content)',
    up: (db) => {
      // Admin-created content must survive `npm run db:seed` (which syncs seed
      // content by fixed ids). `is_custom = 1` marks rows created in the admin
      // panel; seed only replaces rows it owns.
      const additions: Array<[string, string, string]> = [
        ['lessons', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['units', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['courses', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['stories', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['grammar_topics', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['pronunciation_items', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
        ['vocabulary', 'is_custom', 'INTEGER NOT NULL DEFAULT 0'],
      ];
      for (const [table, column, ddl] of additions) {
        if (!columnExists(db, table, column)) {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
        }
      }
    },
  },
  {
    version: 3,
    name: 'admin-created question bank growth (lesson_sections metadata)',
    up: (db) => {
      if (!columnExists(db, 'lesson_sections', 'updated_at')) {
        db.exec(`ALTER TABLE lesson_sections ADD COLUMN updated_at TEXT`);
      }
    },
  },
  {
    version: 4,
    name: 'custom-content flag for questions (admin-authored questions survive db:seed)',
    up: (db) => {
      if (!columnExists(db, 'questions', 'is_custom')) {
        db.exec(`ALTER TABLE questions ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0`);
      }
    },
  },
  {
    version: 5,
    name: 'users.token_version for admin session revocation / password reset',
    up: (db) => {
      if (!columnExists(db, 'users', 'token_version')) {
        db.exec(`ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0`);
      }
    },
  },
  {
    version: 6,
    name: 'vocabulary.is_custom (admin-created vocabulary survives db:seed)',
    up: (db) => {
      // v2 originally shipped without vocabulary.is_custom, so databases that
      // migrated before the addition still lack the column even though the
      // seed upsert relies on it. Add it idempotently here.
      if (!columnExists(db, 'vocabulary', 'is_custom')) {
        db.exec(`ALTER TABLE vocabulary ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0`);
      }
    },
  },
];

/** Apply schema + pending migrations (idempotent). Called on DB open and by `npm run db:migrate`. */
export function migrate(db: DB, opts: { quiet?: boolean } = {}): { applied: number[]; current: number } {
  db.exec(SCHEMA_SQL);
  const current = Number((db.prepare(`PRAGMA user_version`).get() as { user_version: number }).user_version || 0);
  const applied: number[] = [];
  for (const m of MIGRATIONS) {
    if (m.version <= current) continue;
    const tx = db.transaction(() => {
      m.up(db);
      db.pragma(`user_version = ${m.version}`);
    });
    tx();
    applied.push(m.version);
    if (!opts.quiet) console.log(`✔ migration ${m.version}: ${m.name}`);
  }
  return { applied, current: Math.max(current, ...MIGRATIONS.map((m) => m.version)) };
}

if (require.main === module) {
  const res = migrate(getDb());
  console.log(res.applied.length ? `✔ schema applied; migrations: ${res.applied.join(', ')}` : `✔ schema applied; already at v${res.current}`);
}
