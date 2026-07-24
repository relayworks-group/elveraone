import { Worker } from 'bullmq';
import { redis } from '../lib/redis.js';
import { logger } from '../lib/logger.js';
import { db } from '../db/models/index.js';
import { sendEmail } from '../integrations/email/index.js';
import { buildOnboardingEmail } from '../emails/onboarding.js';
import { ONBOARDING_QUEUE, OnboardingJobSchema } from './onboarding.queue.js';

const { Workspace } = db;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Process one drip step. Guards on live state so the series self-cancels: if
 * the workspace was deleted or has upgraded off the trial, the step (and the
 * rest of the drip's effect) is skipped rather than sent.
 */
export async function processOnboardingStep(job) {
  const data = OnboardingJobSchema.parse(job.data);
  const ws = await Workspace.findByPk(data.workspace_id);
  if (!ws) return { skipped: 'workspace-gone' };
  if (ws.plan !== 'trial') return { skipped: 'not-trial' };

  let trialDaysLeft;
  if (ws.trial_ends_at) {
    trialDaysLeft = Math.max(0, Math.round((new Date(ws.trial_ends_at).getTime() - Date.now()) / DAY));
  }

  const content = buildOnboardingEmail(data.step, {
    name: data.name,
    businessName: data.business_name || ws.name,
    trialDaysLeft,
  });
  await sendEmail({ to: data.email, ...content, trackClicks: false });
  logger.info({ workspaceId: data.workspace_id, step: data.step }, 'Onboarding drip email sent');
  return { sent: data.step };
}

export function createOnboardingWorker() {
  const connection = redis.duplicate();
  const worker = new Worker(ONBOARDING_QUEUE, processOnboardingStep, { connection, concurrency: 5 });
  const close = worker.close.bind(worker);
  worker.close = async (...args) => {
    await close(...args);
    await connection.quit();
  };
  worker.on('error', (err) => logger.error({ err: err.message }, 'Onboarding worker error'));
  return worker;
}
