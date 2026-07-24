import { Queue } from 'bullmq';
import { z } from 'zod';
import { redis } from '../lib/redis.js';

export const ONBOARDING_QUEUE = 'onboarding';

const DAY = 24 * 60 * 60 * 1000;

// The drip schedule. Each step is one delayed job; the worker stops the series
// early if the workspace has upgraded. Deterministic jobIds make enqueue
// idempotent and let cancellation target jobs by workspace.
export const ONBOARDING_STEPS = [
  { step: 'tips', delayMs: 1 * DAY },
  { step: 'explore', delayMs: 3 * DAY },
  { step: 'trial_ending', delayMs: 7 * DAY },
];

export const OnboardingJobSchema = z.object({
  workspace_id: z.string().length(26),
  user_id: z.string().length(26),
  email: z.string().email(),
  name: z.string().optional().nullable(),
  business_name: z.string().optional().nullable(),
  step: z.enum(['tips', 'explore', 'trial_ending']),
});

const onboardingQueue = new Queue(ONBOARDING_QUEUE, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 1000,
    removeOnFail: 1000,
    attempts: 3,
    backoff: { type: 'exponential', delay: 60000 },
  },
});

const jobIdFor = (workspaceId, step) => `onboarding:${workspaceId}:${step}`;

/** Schedule the whole drip for a freshly-created workspace. */
export async function enqueueOnboardingDrip({ workspace_id, user_id, email, name, business_name }) {
  const jobs = [];
  for (const { step, delayMs } of ONBOARDING_STEPS) {
    const data = OnboardingJobSchema.parse({ workspace_id, user_id, email, name, business_name, step });
    jobs.push(await onboardingQueue.add(step, data, { delay: delayMs, jobId: jobIdFor(workspace_id, step) }));
  }
  return jobs;
}

/**
 * Cancel any still-pending drip jobs for a workspace — call when the user
 * upgrades or finishes onboarding. (The worker also guards on the plan, so a
 * missed cancel is harmless.)
 */
export async function cancelOnboardingDrip(workspaceId) {
  let removed = 0;
  for (const { step } of ONBOARDING_STEPS) {
    const job = await onboardingQueue.getJob(jobIdFor(workspaceId, step));
    if (job) {
      await job.remove().catch(() => {});
      removed += 1;
    }
  }
  return removed;
}

export { onboardingQueue };
