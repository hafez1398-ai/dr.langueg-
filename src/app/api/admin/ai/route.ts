import { getDb, safeJson } from '@/lib/db';
import { withAuth, ok, readJson, fail } from '@/lib/api';
import { publicAiConfig, getProvider } from '@/lib/ai/provider';
import { getLimits, saveSetting } from '@/lib/settings';
import { listErrorRules } from '@/lib/ai/errors';
import { logAiUsage } from '@/lib/ai/usage';

export const runtime = 'nodejs';

/** GET /api/admin/ai → AI usage analytics + config status */
export const GET = withAuth(
  async () => {
    const db = getDb();
    const cfg = publicAiConfig();
    const totals = db.prepare(`SELECT COUNT(*) calls, COALESCE(SUM(tokens_in),0) tin, COALESCE(SUM(tokens_out),0) tout, COALESCE(ROUND(AVG(latency_ms),0),0) avg_latency, COALESCE(SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END),0) failures FROM ai_usage_log`).get() as Record<string, number>;
    const byPurpose = db.prepare(`SELECT purpose, provider, COUNT(*) calls, COALESCE(SUM(tokens_in),0) tin, COALESCE(SUM(tokens_out),0) tout, COALESCE(ROUND(AVG(latency_ms),0),0) avg_latency, COALESCE(SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END),0) failures FROM ai_usage_log GROUP BY purpose, provider ORDER BY calls DESC`).all() as Array<Record<string, unknown>>;
    const recent = db.prepare(`SELECT l.id, l.provider, l.model, l.purpose, l.tokens_in, l.tokens_out, l.latency_ms, l.success, l.created_at, u.name user_name FROM ai_usage_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 20`).all() as Array<Record<string, unknown>>;
    const daily = db.prepare(`SELECT substr(created_at,1,10) day, COUNT(*) calls, COALESCE(SUM(tokens_in + tokens_out),0) tokens FROM ai_usage_log WHERE created_at >= ? GROUP BY day ORDER BY day`).all(new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10)) as Array<Record<string, unknown>>;
    return ok({
      config: { provider: cfg.provider, configured: cfg.configured, model: cfg.model },
      limits: getLimits(db),
      totals: { calls: totals.calls || 0, tokensIn: totals.tin || 0, tokensOut: totals.tout || 0, avgLatencyMs: totals.avg_latency || 0, failures: totals.failures || 0 },
      byPurpose: byPurpose.map((b) => ({ purpose: b.purpose, provider: b.provider, calls: b.calls, tokensIn: b.tin, tokensOut: b.tout, avgLatencyMs: b.avg_latency, failures: b.failures })),
      recent: recent.map((r) => ({ id: r.id, provider: r.provider, model: r.model, purpose: r.purpose, tokensIn: r.tokens_in, tokensOut: r.tokens_out, latencyMs: r.latency_ms, success: Boolean(r.success), createdAt: r.created_at, userName: r.user_name })),
      daily,
      errorRules: listErrorRules(),
      engine: { localEngine: 'lingua-rule-engine', errorRules: listErrorRules().length },
    });
  },
  { roles: ['admin'] },
);

/** POST /api/admin/ai → test provider connectivity / update limits */
export const POST = withAuth(
  async ({ req }) => {
    const db = getDb();
    const body = await readJson<{ action?: 'test' | 'update-limits'; tutorDailyMessages?: number; conversationDailySessions?: number }>(req);
    if (body.action === 'test') {
      const provider = getProvider();
      const started = Date.now();
      if (provider.name === 'local') {
        // The built-in engine needs no network round-trip; report it as a healthy local check.
        const localRes = { provider: 'local', model: provider.model, success: true, latencyMs: Math.max(1, Date.now() - started), error: null as string | null, content: 'LINGUA local rule-engine is active' };
        logAiUsage(db, { provider: 'local', model: provider.model, purpose: 'admin-test', tokensIn: 0, tokensOut: 0, latencyMs: localRes.latencyMs, success: true });
        return ok(localRes);
      }
      const res = await provider.complete([{ role: 'user', content: 'Reply with the single word: OK' }], { maxTokens: 10, temperature: 0 });
      logAiUsage(db, { provider: res.provider, model: res.model, purpose: 'admin-test', tokensIn: res.tokensIn, tokensOut: res.tokensOut, latencyMs: res.latencyMs, success: res.success });
      return ok({ provider: res.provider, model: res.model, success: res.success, latencyMs: res.latencyMs || Date.now() - started, error: res.error || null, content: res.success ? res.content.slice(0, 80) : null });
    }
    if (body.action === 'update-limits') {
      const current = getLimits(db);
      const patch: Record<string, unknown> = {};
      if (body.tutorDailyMessages !== undefined) patch.tutorDailyMessages = Math.max(1, Math.min(1000, Math.round(Number(body.tutorDailyMessages))));
      if (body.conversationDailySessions !== undefined) patch.conversationDailySessions = Math.max(1, Math.min(200, Math.round(Number(body.conversationDailySessions))));
      saveSetting(db, 'limits', patch);
      return ok({ limits: getLimits(db) });
    }
    return fail('عملیات نامعتبر است.');
  },
  { roles: ['admin'] },
);
