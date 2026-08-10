import { ValidationError } from '../../lib/errors.js';
import { generateJson } from '../../integrations/llm/index.js';
import { db } from '../../db/models/index.js';
import { storePageService } from '../storefront/store-page.service.js';
import { assertWithinBudget, recordUsage, getBudgetStatus } from './ai-budget.js';
import {
  buildStorefrontSystemPrompt,
  buildStorefrontUserPrompt,
  computeStorefrontSections,
} from './ai-storefront.js';

const { BusinessSettings, Workspace } = db;

// Best-effort store name so the assistant writes on-brand copy in a redesign.
async function storeName(workspaceId) {
  const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
  if (settings?.business_name) return settings.business_name;
  const ws = await Workspace.findByPk(workspaceId);
  return ws?.name || 'the store';
}

const TONES = ['professional', 'casual', 'enthusiastic'];

const SYSTEM_PROMPT = `You are a product copywriter for a small-business eCommerce platform.
Given a product name (and optional category), generate three short product
descriptions, each in a different tone. Each description must:
- be 2 to 3 sentences (max ~220 characters)
- focus on what the product is and one or two real benefits
- avoid hype words like "ultimate", "revolutionary", "game-changer"
- be safe for an Australian small business storefront (no medical claims,
  no false guarantees)

Also produce one short SEO tagline (max ~60 characters) suitable for a page
title / meta description — punchy, keyword-relevant, no hype words.

Return ONLY a JSON object with this exact shape:
{
  "options": [
    { "tone": "professional", "text": "..." },
    { "tone": "casual",       "text": "..." },
    { "tone": "enthusiastic", "text": "..." }
  ],
  "seo_tagline": "..."
}`;

function buildUserPrompt({ name, category, sku, current_description, bullet_points }) {
  const lines = [`Product name: ${name}`];
  if (category) lines.push(`Category: ${category}`);
  if (sku) lines.push(`SKU: ${sku}`);
  if (bullet_points?.length) {
    lines.push('Key features / selling points to work into the copy:');
    for (const b of bullet_points) lines.push(`- ${b}`);
  }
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

// SEO tagline is best-effort — trim to a sensible length; null if the model
// omitted it (the descriptions are the primary output).
function normaliseTagline(parsed) {
  const t = typeof parsed?.seo_tagline === 'string' ? parsed.seo_tagline.trim() : '';
  return t ? t.slice(0, 120) : null;
}

export const aiService = {
  async generateProductCopy(workspaceId, { name, category, sku, current_description, bullet_points }) {
    await assertWithinBudget(workspaceId);
    const { json, tokens } = await generateJson({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({ name, category, sku, current_description, bullet_points }),
      temperature: 0.7,
    });
    await recordUsage(workspaceId, tokens);
    return { options: normaliseOptions(json), seo_tagline: normaliseTagline(json) };
  },

  /**
   * AI-assisted storefront edit (Jira 10.2). Ask the LLM for one structured
   * action, validate it against the store-page block schemas, and return the
   * resulting block list. The transform does NOT persist — the editor injects
   * the returned blocks into its working draft so the change is visible
   * immediately, and the merchant saves/publishes through the normal flow.
   * `blocks` is the editor's current working document; if omitted we fall back
   * to the page's stored blocks.
   */
  async storefrontEdit(workspaceId, { page_id, instruction, blocks, insert_at: insertAt }) {
    await assertWithinBudget(workspaceId);
    const page = await storePageService.getById(workspaceId, page_id); // 404s if not ours
    const current = Array.isArray(blocks) ? blocks : page.blocks || [];
    const name = await storeName(workspaceId);

    const { json, tokens } = await generateJson({
      system: buildStorefrontSystemPrompt(name),
      user: buildStorefrontUserPrompt(current, instruction, { pageType: page.page_type }),
      temperature: 0.4,
    });
    await recordUsage(workspaceId, tokens); // the call cost tokens even if the action is rejected

    const result = computeStorefrontSections(current, json, { insertAt });
    const summary = typeof json.summary === 'string' ? json.summary.slice(0, 300) : null;
    return { blocks: result.sections, applied: result.applied, summary };
  },

  usage(workspaceId) {
    return getBudgetStatus(workspaceId);
  },
};
