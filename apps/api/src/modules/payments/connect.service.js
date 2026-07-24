import { db } from '../../db/models/index.js';
import { config } from '../../lib/config.js';
import { NotFoundError } from '../../lib/errors.js';
import {
  createConnectAccount,
  createAccountLink,
  retrieveConnectAccount,
} from '../../integrations/stripe/index.js';

const { Workspace } = db;

const RETURN_URL = `${config.appBaseUrl}/settings?tab=payments&connect=return`;
const REFRESH_URL = `${config.appBaseUrl}/settings?tab=payments&connect=refresh`;

/** Project a connected-account status for the merchant dashboard. */
function publicStatus(ws) {
  return {
    connected: !!ws.stripe_account_id,
    charges_enabled: !!ws.stripe_charges_enabled,
    details_submitted: !!ws.stripe_details_submitted,
    payouts_enabled: !!ws.stripe_payouts_enabled,
    onboarded_at: ws.stripe_connect_onboarded_at,
    // Ready to take storefront payments only when charges are live.
    ready: !!ws.stripe_account_id && !!ws.stripe_charges_enabled,
  };
}

/** Copy the capability flags from a Stripe Account onto the workspace row. */
async function syncFromAccount(ws, account) {
  const wasReady = ws.stripe_charges_enabled;
  ws.stripe_charges_enabled = !!account.charges_enabled;
  ws.stripe_details_submitted = !!account.details_submitted;
  ws.stripe_payouts_enabled = !!account.payouts_enabled;
  if (account.charges_enabled && !wasReady && !ws.stripe_connect_onboarded_at) {
    ws.stripe_connect_onboarded_at = new Date();
  }
  await ws.save();
  return ws;
}

export const connectService = {
  /**
   * Current Connect status for a workspace. When an account exists, refresh
   * the capability flags from Stripe so the dashboard reflects reality
   * (onboarding may have completed in the hosted flow since last check).
   */
  async getStatus(workspaceId) {
    const ws = await Workspace.findByPk(workspaceId);
    if (!ws) throw new NotFoundError('Workspace');
    if (ws.stripe_account_id) {
      const account = await retrieveConnectAccount(ws.stripe_account_id);
      await syncFromAccount(ws, account);
    }
    return publicStatus(ws);
  },

  /**
   * Start (or resume) Stripe Express onboarding. Creates the connected
   * account on first call, then returns a fresh hosted onboarding link.
   * Account Links are single-use and short-lived, so we always mint a new
   * one rather than caching.
   */
  async createOnboardingLink(workspaceId, { email } = {}) {
    const ws = await Workspace.findByPk(workspaceId);
    if (!ws) throw new NotFoundError('Workspace');

    if (!ws.stripe_account_id) {
      const account = await createConnectAccount({
        email,
        country: config.stripe.connectCountry,
        workspaceId: ws.id,
        businessName: ws.name,
      });
      ws.stripe_account_id = account.id;
      await ws.save();
    }

    const link = await createAccountLink({
      accountId: ws.stripe_account_id,
      refreshUrl: REFRESH_URL,
      returnUrl: RETURN_URL,
    });
    return { url: link.url };
  },

  /** Webhook entry point — sync flags when Stripe reports an account change. */
  async syncByAccountId(accountId, account) {
    const ws = await Workspace.findOne({ where: { stripe_account_id: accountId } });
    if (!ws) return null;
    return syncFromAccount(ws, account);
  },
};
