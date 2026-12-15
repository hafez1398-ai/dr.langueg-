import { getDb } from '@/lib/db';
import { aiConfig } from '@/lib/ai/provider';
import { ok } from '@/lib/api';

export const runtime = 'nodejs';

export const GET = async () => {
  let dbOk = false;
  let counts: Record<string, number> = {};
  try {
    const db = getDb();
    db.prepare('SELECT 1').get();
    dbOk = true;
    for (const t of ['users', 'lessons', 'vocabulary', 'questions']) {
      counts[t] = (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as { c: number }).c;
    }
  } catch {
    dbOk = false;
  }
  const cfg = aiConfig();
  return ok({
    status: dbOk ? 'healthy' : 'degraded',
    time: new Date().toISOString(),
    database: dbOk ? 'sqlite' : 'unavailable',
    counts,
    ai: { provider: cfg.provider, configured: cfg.configured, model: cfg.provider === 'anthropic' ? cfg.anthropicModel : cfg.provider === 'local' ? 'lingua-rule-engine' : cfg.openaiModel },
  });
};
