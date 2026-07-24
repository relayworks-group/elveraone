import { Worker } from 'bullmq';
import { logger } from '../lib/logger.js';
import { sendEmail } from '../integrations/email/index.js';
import { buildOnboardingEmail } from '../emails/onboarding.js';
import { bullConnection, QUEUE_NAMES } from './index.js';

/**
 * Onboarding-drip worker. Each delayed job sends one step of the sequence.
 * Enqueue/cancel live in ./index.js (producer side) so the API can schedule
 * and cancel without importing the worker.
 */
export function startDripWorker() {
  const worker = new Worker(
    QUEUE_NAMES.drip,
    async (job) => {
      const { email, name, step } = job.data;
      if (!email) return;
      const { subject, html, text } = buildOnboardingEmail(step, { name });
      await sendEmail({ to: email, subject, html, text, trackClicks: true, trackOpens: true });
      logger.info({ jobId: job.id, step }, 'Onboarding drip email sent');
    },
    { connection: bullConnection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err: err.message }, 'Drip job failed'));

  return worker;
}
