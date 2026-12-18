import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA_SQL } from './schema';
import { migrate } from './migrate';

export type DB = Database.Database;

const globalForDb = globalThis as unknown as { __linguaDb?: DB; __linguaMigrated?: boolean };

export function getDbPath(): string {
  return process.env.DATABASE_PATH || path.join(process.cwd(), '.data', 'lingua.db');
}

export function getDb(): DB {
  if (globalForDb.__linguaDb && globalForDb.__linguaDb.open) return globalForDb.__linguaDb;
  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);
  globalForDb.__linguaDb = db;
  // Central migrations (server-authoritative grading tables, custom-content
  // flags, …). Run once per process; idempotent thanks to PRAGMA user_version.
  if (!globalForDb.__linguaMigrated) {
    globalForDb.__linguaMigrated = true;
    try {
      migrate(db, { quiet: true });
    } catch (err) {
      console.error('[db] migration failed:', err);
    }
  }
  return db;
}

/** For tests: open an isolated in-memory database with the full schema. */
export function createMemoryDb(): DB {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);
  // Keep the test schema identical to production (is_custom flags, etc.).
  migrate(db, { quiet: true });
  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayStr(d: Date = new Date()): string {
  // YYYY-MM-DD in UTC
  return d.toISOString().slice(0, 10);
}

export function safeJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}
