import { resolveStorefront } from '../public/tenant.js';
import { UnauthorizedError } from '../../lib/errors.js';
import {
  signCustomerToken,
  setCustomerCookie,
  clearCustomerCookie,
  readCustomerToken,
} from '../../lib/customer-token.js';
import { customerAuthService } from './customer-auth.service.js';

// Resolve the tenant, then the signed-in customer id from the cookie. Throws
// 401 when there's no valid customer session for this store.
async function requireCustomer(req) {
  const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
  const customerId = readCustomerToken(req, workspace_id);
  if (!customerId) throw new UnauthorizedError('Not signed in');
  return { workspaceId: workspace_id, customerId };
}

export const customerAuthController = {
  async register(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const customer = await customerAuthService.register(workspace_id, req.body);
    setCustomerCookie(res, signCustomerToken({ customerId: customer.id, workspaceId: workspace_id }));
    res.status(201).json({ data: customer });
  },

  async login(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const customer = await customerAuthService.login(workspace_id, req.body);
    setCustomerCookie(res, signCustomerToken({ customerId: customer.id, workspaceId: workspace_id }));
    res.json({ data: customer });
  },

  async logout(req, res) {
    clearCustomerCookie(res);
    res.json({ data: { ok: true } });
  },

  async me(req, res) {
    const { workspaceId, customerId } = await requireCustomer(req);
    const customer = await customerAuthService.me(workspaceId, customerId);
    res.json({ data: customer });
  },

  async listOrders(req, res) {
    const { workspaceId, customerId } = await requireCustomer(req);
    const orders = await customerAuthService.listOrders(workspaceId, customerId);
    res.json({ data: orders });
  },
};
