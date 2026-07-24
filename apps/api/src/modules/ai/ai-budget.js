import { config } from '../../lib/config.js';
import { RateLimitError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';

const { AiUsage } = db;

// Budget windows are UTC calendar days — simple, and matches how the DB stores
// usage_date. A workspace in AEST resets a few hours into its afternoon.
const todayUtc = () => new Date().toISOString().slice(0, 10);

async function currentUsage(workspaceId) {
  const row = await AiUsage.findOne({
    where: { workspace_id: workspaceId, usage_date: todayUtc() },
  });
  return row ? Number(row.total_tokens) : 0;
}

/** Throw 429 if the workspace has already spent its daily token budget. */
export async function assertWithinBudget(workspaceId) {
  const budget = config.llm.dailyTokenBudget;
  if (!budget || budget <= 0) return; // budgeting disabled
  const used = await currentUsage(workspaceId);
  if (used >= budget) {
    throw new RateLimitError(
      `Daily AI token budget reached (${budget.toLocaleString('en-US')} tokens). Try again tomorrow.`,
    );
  }
}

/** Add the tokens a completed call cost to today's tally (atomic increment). */
export async function recordUsage(workspaceId, tokens) {
  const usage_date = todayUtc();
  const [row] = await AiUsage.findOrCreate({
    where: { workspace_id: workspaceId, usage_date },
    defaults: { workspace_id: workspaceId, usage_date, total_tokens: 0, calls: 0 },
  });
  await row.increment({ total_tokens: Math.max(0, Number(tokens) || 0), calls: 1 });
}

/** For the UI: today's spend, the budget, and what's left. */
export async function getBudgetStatus(workspaceId) {
  const budget = config.llm.dailyTokenBudget;
  const used = await currentUsage(workspaceId);
  return {
    date: todayUtc(),
    used,
    budget: budget > 0 ? budget : null,
    remaining: budget > 0 ? Math.max(0, budget - used) : null,
  };
}
