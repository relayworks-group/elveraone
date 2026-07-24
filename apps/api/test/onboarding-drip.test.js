/**
 * Onboarding drip queue (Jira 7.9). Delayed BullMQ jobs nudge new trial users;
 * the worker self-cancels the series once the workspace upgrades. We test the
 * step processor's guards directly and the enqueue/cancel lifecycle against
 * Redis (delays aren't fast-forwarded).
 */
import { db } from '../src/db/models/index.js';
import { generateId } from '../src/lib/ids.js';
import { processOnboardingStep } from '../src/queues/onboarding.worker.js';
import {
  enqueueOnboardingDrip,
  cancelOnboardingDrip,
  onboardingQueue,
  ONBOARDING_STEPS,
} from '../src/queues/onboarding.queue.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Workspace } = db;

beforeEach(resetDb);
afterAll(closeConnections);

const jobFor = (over) => ({
  data: {
    workspace_id: over.workspace_id,
    user_id: over.user_id || generateId(),
    email: over.email || 'owner@example.com',
    name: over.name ?? 'Mia Cheng',
    business_name: over.business_name ?? 'Northstar',
    step: over.step || 'tips',
  },
});

describe('onboarding step processor', () => {
  test('sends the step email for a workspace still on trial', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent); // trial by default
    const res = await processOnboardingStep(jobFor({ workspace_id: ws.id, step: 'tips' }));
    expect(res).toEqual({ sent: 'tips' });
  });

  test('skips once the workspace has upgraded off the trial', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await Workspace.update({ plan: 'advanced' }, { where: { id: ws.id } });
    const res = await processOnboardingStep(jobFor({ workspace_id: ws.id, step: 'explore' }));
    expect(res).toEqual({ skipped: 'not-trial' });
  });

  test('skips a deleted workspace', async () => {
    const res = await processOnboardingStep(jobFor({ workspace_id: generateId(), step: 'trial_ending' }));
    expect(res).toEqual({ skipped: 'workspace-gone' });
  });
});

describe('drip enqueue / cancel', () => {
  test('enqueues one delayed job per step, and cancel removes them all', async () => {
    const workspace_id = generateId();
    try {
      const jobs = await enqueueOnboardingDrip({
        workspace_id,
        user_id: generateId(),
        email: 'owner@example.com',
        name: 'Mia',
        business_name: 'Northstar',
      });
      expect(jobs).toHaveLength(ONBOARDING_STEPS.length);

      for (const { step } of ONBOARDING_STEPS) {
        const job = await onboardingQueue.getJob(`onboarding:${workspace_id}:${step}`);
        expect(job).toBeTruthy();
      }

      const removed = await cancelOnboardingDrip(workspace_id);
      expect(removed).toBe(ONBOARDING_STEPS.length);
      const gone = await onboardingQueue.getJob(`onboarding:${workspace_id}:tips`);
      expect(gone).toBeFalsy();
    } finally {
      await cancelOnboardingDrip(workspace_id); // belt-and-braces cleanup
    }
  });
});
