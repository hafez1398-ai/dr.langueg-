import type { DB } from '@/lib/db';

/** Record an AI call in `ai_usage_log` for admin analytics & cost control. */
export function logAiUsage(
  db: DB,
  entry: {
    userId?: number | null;
    provider: string;
    model: string;
    purpose: string;
    tokensIn?: number;
    tokensOut?: number;
    latencyMs?: number;
    success?: boolean;
  },
): void {
  try {
    db.prepare(
      `INSERT INTO ai_usage_log (user_id, provider, model, purpose, tokens_in, tokens_out, latency_ms, success) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      entry.userId ?? null,
      entry.provider,
      entry.model,
      entry.purpose,
      entry.tokensIn ?? 0,
      entry.tokensOut ?? 0,
      entry.latencyMs ?? 0,
      entry.success === false ? 0 : 1,
    );
  } catch {
    /* best-effort */
  }
}
