import { ValidationError } from '../../lib/errors.js';
import { generateJson } from '../../integrations/llm/index.js';

const TONES = ['professional', 'casual', 'enthusiastic'];

const SYSTEM_PROMPT = `You are a product copywriter for a small-business eCommerce platform.
Given a product name (and optional category), generate three short product
descriptions, each in a different tone. Each description must:
- be 2 to 3 sentences (max ~220 characters)
- focus on what the product is and one or two real benefits
- avoid hype words like "ultimate", "revolutionary", "game-changer"
- be safe for an Australian small business storefront (no medical claims,
  no false guarantees)

Return ONLY a JSON object with this exact shape:
{
  "options": [
    { "tone": "professional", "text": "..." },
    { "tone": "casual",       "text": "..." },
    { "tone": "enthusiastic", "text": "..." }
  ]
}`;

function buildUserPrompt({ name, category, sku, current_description }) {
  const lines = [`Product name: ${name}`];
  if (category) lines.push(`Category: ${category}`);
  if (sku) lines.push(`SKU: ${sku}`);
  if (current_description) lines.push(`Existing description (improve on it): ${current_description}`);
  return lines.join('\n');
}

/**
 * Validate that the LLM returned the expected shape. We use `response_format:
 * json_object` upstream so we always get valid JSON, but the shape can still
 * drift — we keep this loose-but-defensive.
 */
function normaliseOptions(parsed) {
  const options = Array.isArray(parsed?.options) ? parsed.options : [];
  const valid = options
    .filter((o) => o && typeof o.text === 'string' && o.text.trim() && TONES.includes(o.tone))
    .map((o) => ({ tone: o.tone, text: o.text.trim() }));
  if (!valid.length) {
    throw new ValidationError('AI did not return any usable descriptions');
  }
  return valid;
}

export const aiService = {
  async generateProductCopy({ name, category, sku, current_description }) {
    const parsed = await generateJson({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({ name, category, sku, current_description }),
      temperature: 0.7,
    });
    return { options: normaliseOptions(parsed) };
  },
};
