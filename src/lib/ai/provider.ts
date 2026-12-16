/**
 * AI Provider abstraction
 * ──────────────────────
 * LINGUA AI talks to language models through a single interface. Providers are
 * configured purely with environment variables — API keys never reach the browser.
 *
 *   AI_PROVIDER = local | openai | anthropic | openai-compatible
 *   OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL
 *   ANTHROPIC_API_KEY / ANTHROPIC_MODEL
 *
 * "local" is a fully functional deterministic engine built on the platform's own
 * curriculum data: it runs the tutor, error analysis, conversation and adaptive
 * planning with no external service. External providers upgrade free-form
 * generation (natural conversation, richer explanations) when keys are present.
 */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  purpose?: string;
  userId?: number | null;
}

export interface CompletionResult {
  content: string;
  provider: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  success: boolean;
  error?: string;
}

export interface AiProvider {
  name: string;
  model: string;
  available: boolean;
  complete(messages: ChatMessage[], opts?: CompletionOptions): Promise<CompletionResult>;
}

export function aiConfig() {
  const provider = (process.env.AI_PROVIDER || '').toLowerCase().trim();
  const openaiKey = process.env.OPENAI_API_KEY || '';
  const anthropicKey = process.env.ANTHROPIC_API_KEY || '';
  const openaiBase = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const openaiModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const anthropicModel = process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest';
  const anthropicBase = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');

  let resolved = provider;
  if (!resolved) {
    if (openaiKey) resolved = 'openai';
    else if (anthropicKey) resolved = 'anthropic';
    else resolved = 'local';
  }
  if (resolved === 'openai' && !openaiKey) resolved = 'local';
  if (resolved === 'anthropic' && !anthropicKey) resolved = 'local';

  return {
    provider: resolved as 'local' | 'openai' | 'openai-compatible' | 'anthropic',
    openaiKey,
    openaiBase,
    openaiModel,
    anthropicKey,
    anthropicModel,
    anthropicBase,
    configured: resolved !== 'local',
  };
}

/**
 * Safe subset of `aiConfig()` for admin UI responses — never includes API keys
 * or raw base URLs, only what the dashboard needs to display status.
 */
export function publicAiConfig() {
  const cfg = aiConfig();
  return {
    provider: cfg.provider,
    configured: cfg.configured,
    model: cfg.provider === 'anthropic' ? cfg.anthropicModel : cfg.provider === 'local' ? 'lingua-rule-engine' : cfg.openaiModel,
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 30_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

class OpenAICompatibleProvider implements AiProvider {
  name: string;
  model: string;
  available = true;
  private apiKey: string;
  private baseUrl: string;
  constructor(name: string, apiKey: string, baseUrl: string, model: string) {
    this.name = name;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
  }
  async complete(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<CompletionResult> {
    const started = Date.now();
    try {
      const body: Record<string, unknown> = {
        model: this.model,
        messages,
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxTokens ?? 700,
      };
      if (opts.json) body.response_format = { type: 'json_object' };
      const res = await fetchWithTimeout(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Provider ${this.name} returned ${res.status}: ${text.slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = data.choices?.[0]?.message?.content?.trim() || '';
      return {
        content,
        provider: this.name,
        model: this.model,
        tokensIn: data.usage?.prompt_tokens ?? 0,
        tokensOut: data.usage?.completion_tokens ?? 0,
        latencyMs: Date.now() - started,
        success: true,
      };
    } catch (err) {
      return {
        content: '',
        provider: this.name,
        model: this.model,
        tokensIn: 0,
        tokensOut: 0,
        latencyMs: Date.now() - started,
        success: false,
        error: err instanceof Error ? err.message : 'unknown error',
      };
    }
  }
}

class AnthropicProvider implements AiProvider {
  name = 'anthropic';
  model: string;
  available = true;
  private apiKey: string;
  private baseUrl: string;
  constructor(apiKey: string, baseUrl: string, model: string) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
  }
  async complete(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<CompletionResult> {
    const started = Date.now();
    try {
      const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const rest = messages.filter((m) => m.role !== 'system');
      const res = await fetchWithTimeout(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: opts.maxTokens ?? 700,
          temperature: opts.temperature ?? 0.7,
          system: system || undefined,
          messages: rest.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Provider anthropic returned ${res.status}: ${text.slice(0, 300)}`);
      }
      const data = (await res.json()) as {
        content?: Array<{ type: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const content = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text || '').join('').trim();
      return {
        content,
        provider: 'anthropic',
        model: this.model,
        tokensIn: data.usage?.input_tokens ?? 0,
        tokensOut: data.usage?.output_tokens ?? 0,
        latencyMs: Date.now() - started,
        success: true,
      };
    } catch (err) {
      return {
        content: '',
        provider: 'anthropic',
        model: this.model,
        tokensIn: 0,
        tokensOut: 0,
        latencyMs: Date.now() - started,
        success: false,
        error: err instanceof Error ? err.message : 'unknown error',
      };
    }
  }
}

class LocalProvider implements AiProvider {
  name = 'local';
  model = 'lingua-rule-engine';
  available = true;
  async complete(): Promise<CompletionResult> {
    return {
      content: '',
      provider: 'local',
      model: this.model,
      tokensIn: 0,
      tokensOut: 0,
      latencyMs: 0,
      success: false,
      error: 'local provider is handled by the built-in deterministic engine',
    };
  }
}

/** Returns the configured provider. Never throws. */
export function getProvider(): AiProvider {
  const cfg = aiConfig();
  if (cfg.provider === 'anthropic' && cfg.anthropicKey) {
    return new AnthropicProvider(cfg.anthropicKey, cfg.anthropicBase, cfg.anthropicModel);
  }
  if ((cfg.provider === 'openai' || cfg.provider === 'openai-compatible') && cfg.openaiKey) {
    return new OpenAICompatibleProvider(cfg.provider, cfg.openaiKey, cfg.openaiBase, cfg.openaiModel);
  }
  return new LocalProvider();
}

/**
 * Ask the configured LLM for a JSON object. Returns null on any failure so
 * callers can fall back to the deterministic engine.
 */
export async function completeJson<T>(
  messages: ChatMessage[],
  opts: CompletionOptions = {},
): Promise<{ data: T | null; raw: CompletionResult | null }> {
  const provider = getProvider();
  if (provider.name === 'local') return { data: null, raw: null };
  const raw = await provider.complete(messages, { ...opts, json: true });
  if (!raw.success || !raw.content) return { data: null, raw };
  try {
    const cleaned = raw.content.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    return { data: JSON.parse(cleaned) as T, raw };
  } catch {
    const match = raw.content.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return { data: JSON.parse(match[0]) as T, raw };
      } catch {
        return { data: null, raw };
      }
    }
    return { data: null, raw };
  }
}

/** Ask the configured LLM for plain text. Returns null on failure. */
export async function completeText(
  messages: ChatMessage[],
  opts: CompletionOptions = {},
): Promise<{ text: string | null; raw: CompletionResult | null }> {
  const provider = getProvider();
  if (provider.name === 'local') return { text: null, raw: null };
  const raw = await provider.complete(messages, opts);
  if (!raw.success || !raw.content) return { text: null, raw };
  return { text: raw.content, raw };
}
