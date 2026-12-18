import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { guardRequestPath } from '@/lib/api';
import { getDb, type DB } from '@/lib/db';
import { saveSetting } from '@/lib/settings';

/**
 * guardRequestPath reads the live DB through getDb(). To keep tests isolated
 * from the real .data/lingua.db we point DATABASE_PATH at a temp file and reset
 * the cached singleton between tests.
 */
const g = globalThis as unknown as { __linguaDb?: DB; __linguaMigrated?: boolean };

let tmpDir: string;
let prevPath: string | undefined;

beforeEach(() => {
  prevPath = process.env.DATABASE_PATH;
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingua-guard-'));
  process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
  delete g.__linguaDb;
  delete g.__linguaMigrated;
});

afterEach(() => {
  try { g.__linguaDb?.close(); } catch { /* ignore */ }
  delete g.__linguaDb;
  delete g.__linguaMigrated;
  if (prevPath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = prevPath;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const student = { id: 5, email: 's@test.local', name: 'دانش‌آموز', role: 'student' as const, level: 'A1' };
const admin = { ...student, id: 1, role: 'admin' as const };

describe('central feature-flag + maintenance guard (withAuth protection)', () => {
  it('lets normal requests through when all flags are on', () => {
    const db = getDb();
    expect(db).toBeTruthy();
    expect(guardRequestPath(student, '/api/tutor')).toBeNull();
    expect(guardRequestPath(student, '/api/conversation/start')).toBeNull();
    expect(guardRequestPath(student, '/api/stories')).toBeNull();
    expect(guardRequestPath(student, '/api/pronunciation/attempt')).toBeNull();
    expect(guardRequestPath(student, '/api/classes')).toBeNull();
  });

  it('blocks learner APIs with 403 when their feature flag is off', async () => {
    const db = getDb();
    saveSetting(db, 'features', { aiTutor: false, conversationLab: false, pronunciationLab: false, stories: false, classes: false });
    for (const p of ['/api/tutor', '/api/conversation/start', '/api/conversation/message', '/api/pronunciation', '/api/pronunciation/attempt', '/api/stories', '/api/stories/lost-cat/complete', '/api/classes']) {
      const res = guardRequestPath(student, p);
      expect(res, p).not.toBeNull();
      expect(res!.status, p).toBe(403);
      const body = await res!.json();
      expect(body.ok).toBe(false);
      expect(body.error || body.message).toBeTruthy();
    }
    // Unrelated APIs are not gated by these flags
    expect(guardRequestPath(student, '/api/lessons/a1-u1-l1')).toBeNull();
    expect(guardRequestPath(student, '/api/practice')).toBeNull();
    expect(guardRequestPath(student, '/api/dashboard')).toBeNull();
  });

  it('blocks maintenance mode with 503 for learners but never for admins', () => {
    const db = getDb();
    saveSetting(db, 'site', { maintenanceMode: true });
    const res = guardRequestPath(student, '/api/practice');
    expect(res).not.toBeNull();
    expect(res!.status).toBe(503);
    expect(guardRequestPath(admin, '/api/practice')).toBeNull();
    expect(guardRequestPath(admin, '/api/admin/settings')).toBeNull();
    // Turning it back off re-opens the API (legacy alias stays in sync)
    saveSetting(db, 'site', { maintenanceMode: false });
    expect(guardRequestPath(student, '/api/practice')).toBeNull();
  });

  it('admin bypasses disabled feature flags', () => {
    const db = getDb();
    saveSetting(db, 'features', { stories: false });
    expect(guardRequestPath(student, '/api/stories')).not.toBeNull();
    expect(guardRequestPath(admin, '/api/stories')).toBeNull();
    expect(guardRequestPath(admin, '/api/admin/content')).toBeNull();
  });
});
