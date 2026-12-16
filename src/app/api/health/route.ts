import { getDb } from '@/lib/db';
import { publicAiConfig } from '@/lib/ai/provider';
import { getFeatures, isMaintenanceOn } from '@/lib/settings';
import { ok } from '@/lib/api';

export const runtime = 'nodejs';

/**
 * GET /api/health → liveness/readiness probe.
 * Reports DB reachability, schema version, table counts, AI provider status and
 * maintenance state. Never exposes secrets, connection strings or user data.
 */
export const GET = async () => {
  let dbOk = false;
  let counts: Record<string, number> = {};
  let schemaVersion: number | null = null;
  let latencyMs = 0;
  const started = Date.now();
  try {
    const db = getDb();
    db.prepare('SELECT 1').get();
    latencyMs = Date.now() - started;
    dbOk = true;
    for (const t of ['users', 'lessons', 'vocabulary', 'questions', 'grammar_topics', 'stories', 'conversation_sessions']) {
      counts[t] = (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as { c: number }).c;
    }
    schemaVersion = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version || 0);
  } catch {
    dbOk = false;
  }
  let maintenance = false;
  let enabledFeatures = 0;
  try {
    if (dbOk) {
      const db = getDb();
      maintenance = isMaintenanceOn(db);
      enabledFeatures = Object.values(getFeatures(db)).filter(Boolean).length;
    }
  } catch {
    /* settings unreadable → report defaults */
  }
  const cfg = publicAiConfig();
  return ok({
    status: dbOk ? 'healthy' : 'degraded',
    time: new Date().toISOString(),
    version: process.env.npm_package_version || null,
    uptimeSec: Math.round(process.uptime()),
    database: dbOk ? 'sqlite' : 'unavailable',
    dbLatencyMs: latencyMs,
    schemaVersion,
    maintenanceMode: maintenance,
    featuresEnabled: enabledFeatures,
    counts,
    ai: { provider: cfg.provider, configured: cfg.configured, model: cfg.model },
  });
};
