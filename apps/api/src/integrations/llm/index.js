import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const TIMEOUT_MS = 20_000;

const DEFAULT_MODEL = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-haiku-4-5-20251001',
};

/**
 * Provider-agnostic LLM adapter. Anthropic (Messages API) and OpenAI (Chat
 * Completions) are both wired up; `LLM_PROVIDER` selects. Each returns the
 * parsed JSON object plus token usage so callers can meter spend.
 */
function selectProvider() {
  const p = config.llm.provider || 'anthropic';
  if (p !== 'openai' && p !== 'anthropic') {
    throw new Error(`LLM_PROVIDER=${p} is not supported. Use "anthropic" or "openai".`);
  }
  return p;
}

function assertConfigured() {
  if (!config.llm.apiKey) {
    // Typed 503 so the client gets an actionable "AI is not configured"
    // instead of a masked 500 — the ops fix is an env var, not a code bug.
    const err = new Error(
      'AI features are not configured on this server (LLM_API_KEY is not set). Set it in /etc/elvera/<env>.env (or apps/api/.env in dev).',
    );
    err.statusCode = 503;
    err.code = 'llm_unconfigured';
    throw err;
  }
}

async function withTimeout(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('LLM request timed out');
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

function parseJsonContent(content) {
  if (!content) throw new Error('LLM returned an empty response');
  try {
    return JSON.parse(content);
  } catch {
    // Models sometimes wrap JSON in prose or a ```json fence — salvage the
    // first {...} span before giving up.
    const match = content.match(/\{[\s\S]*\}/u);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        /* fall through */
      }
    }
    logger.warn({ content }, 'LLM returned non-JSON content');
    throw new Error('LLM returned invalid JSON');
  }
}

function mapHttpError(status, providerMessage) {
  if (status === 401) return new Error('LLM authentication failed — check LLM_API_KEY');
  if (status === 429) return new Error('LLM rate-limited or quota exceeded');
  return new Error(`LLM request failed (${status})${providerMessage ? `: ${providerMessage}` : ''}`);
}

async function callOpenAI({ system, user, model, temperature }) {
  const res = await withTimeout(OPENAI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.llm.apiKey}` },
    body: JSON.stringify({
      model,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    logger.error({ status: res.status, model, body }, 'LLM request failed (openai)');
    let msg = '';
    try {
      msg = JSON.parse(body)?.error?.message || '';
    } catch {
      /* ignore */
    }
    throw mapHttpError(res.status, msg);
  }
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content;
  return { json: parseJsonContent(content), tokens: Number(json.usage?.total_tokens) || 0 };
}

async function callAnthropic({ system, user, model, temperature }) {
  const res = await withTimeout(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.llm.apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      temperature,
      // Anthropic has no json_object mode; steer with the system prompt and
      // prefill an opening brace so the reply starts as JSON.
      system: `${system}\n\nRespond with ONLY a single JSON object and nothing else.`,
      messages: [
        { role: 'user', content: user },
        { role: 'assistant', content: '{' },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    logger.error({ status: res.status, model, body }, 'LLM request failed (anthropic)');
    let msg = '';
    try {
      msg = JSON.parse(body)?.error?.message || '';
    } catch {
      /* ignore */
    }
    throw mapHttpError(res.status, msg);
  }
  const json = await res.json();
  const text = json.content?.map((b) => b.text || '').join('') ?? '';
  // Re-attach the prefilled brace the assistant turn started with.
  const parsed = parseJsonContent(text.trim().startsWith('{') ? text : `{${text}`);
  const usage = json.usage || {};
  const tokens = (Number(usage.input_tokens) || 0) + (Number(usage.output_tokens) || 0);
  return { json: parsed, tokens };
}

// Test seam: when set, generateJson returns this responder's value instead of
// hitting a provider — so integration tests exercise the AI endpoints (budget,
// validation, apply) without a network call or a real key. Never set in prod.
let mockResponder = null;
export function __setMockResponder(fn) {
  mockResponder = fn;
}

/**
 * Send a JSON-mode completion and return `{ json, tokens }`.
 *
 * @param {{ system: string, user: string, model?: string, temperature?: number }} args
 * @returns {Promise<{ json: object, tokens: number }>}
 */
export async function generateJson({ system, user, model, temperature = 0.7 }) {
  if (mockResponder) return mockResponder({ system, user, model, temperature });
  const provider = selectProvider();
  assertConfigured();
  const chosen = model || config.llm.model || DEFAULT_MODEL[provider];
  return provider === 'anthropic'
    ? callAnthropic({ system, user, model: chosen, temperature })
    : callOpenAI({ system, user, model: chosen, temperature });
}

export const __test = { selectProvider, parseJsonContent, DEFAULT_MODEL };
