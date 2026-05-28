import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const TIMEOUT_MS = 20_000;

/**
 * Provider-agnostic LLM adapter. Only OpenAI's Chat Completions is wired up
 * today — the dispatcher leaves room for Anthropic / others without touching
 * service code.
 */
function selectProvider() {
  const p = config.llm.provider || 'openai';
  if (p !== 'openai') {
    throw new Error(
      `LLM_PROVIDER=${p} is configured but only "openai" is implemented today. Set LLM_PROVIDER=openai or wire a new adapter.`,
    );
  }
  return 'openai';
}

/**
 * Send a JSON-mode chat completion to OpenAI and return the parsed object.
 * Pass `system` to set the role, `user` for the user message, and an optional
 * `schema` (just a hint — we use `response_format: { type: 'json_object' }`
 * which forces valid JSON output but doesn't validate the shape).
 *
 * @param {{ system: string, user: string, model?: string, temperature?: number }} args
 * @returns {Promise<object>} parsed JSON object
 */
export async function generateJson({ system, user, model = DEFAULT_MODEL, temperature = 0.7 }) {
  selectProvider();

  if (!config.llm.apiKey) {
    throw new Error(
      'LLM_API_KEY is not set. Configure it in /etc/elvera/<env>.env (or apps/api/.env in dev) before calling the LLM integration.',
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.llm.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      throw new Error('LLM request timed out');
    }
    throw err;
  }
  clearTimeout(timeout);

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    logger.error({ status: res.status, model, body }, 'LLM request failed');
    let openaiMessage = '';
    try {
      openaiMessage = JSON.parse(body)?.error?.message || '';
    } catch {
      // body wasn't JSON; ignore
    }
    if (res.status === 401) throw new Error('LLM authentication failed — check LLM_API_KEY');
    if (res.status === 429) throw new Error('LLM rate-limited or quota exceeded');
    if (res.status === 400 && /invalid model/i.test(openaiMessage)) {
      throw new Error(
        `LLM model "${model}" is invalid or not enabled on this OpenAI key/project. Set LLM_MODEL to one the key can access (e.g. gpt-4o-mini).`,
      );
    }
    throw new Error(`LLM request failed (${res.status})${openaiMessage ? `: ${openaiMessage}` : ''}`);
  }

  const json = await res.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('LLM returned an empty response');
  }
  try {
    return JSON.parse(content);
  } catch {
    logger.warn({ content }, 'LLM returned non-JSON content despite json_object response_format');
    throw new Error('LLM returned invalid JSON');
  }
}
