import argon2 from 'argon2';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { ConflictError, UnauthorizedError, NotFoundError } from '../../lib/errors.js';
import { customerRepository } from '../customer/customer.repository.js';

const { Order } = db;

/** Public projection — never leaks password_hash or CRM-internal fields. */
function publicCustomer(c) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    email_verified: !!c.email_verified_at,
    created_at: c.created_at ?? c.createdAt,
  };
}

export const customerAuthService = {
  /**
   * Register (or claim) a storefront account for one workspace. A CRM row
   * that already exists for this email (from a past order or newsletter
   * signup) but has no password is claimed in place; an email that already
   * has a password is a conflict.
   */
  async register(workspaceId, { email, password, name }) {
    const existing = await customerRepository.findByEmail(workspaceId, email);
    if (existing?.password_hash) {
      throw new ConflictError('An account with this email already exists. Try signing in.');
    }

    const password_hash = await argon2.hash(password, { type: argon2.argon2id });

    let customer;
    if (existing) {
      // Claim the existing CRM row — keep its order history and tags.
      if (existing.deletedAt) await existing.restore();
      existing.password_hash = password_hash;
      existing.name = existing.name || name;
      existing.last_login_at = new Date();
      if (!existing.source) existing.source = 'website';
      await existing.save();
      customer = existing;
    } else {
      customer = await customerRepository.create({
        id: generateId(),
        workspace_id: workspaceId,
        name,
        email,
        password_hash,
        source: 'website',
        tags: ['account'],
        last_login_at: new Date(),
      });
    }

    return publicCustomer(customer);
  },

  /** Verify credentials. Generic error — never reveals whether the email exists. */
  async login(workspaceId, { email, password }) {
    const customer = await customerRepository.findByEmail(workspaceId, email);
    if (!customer || !customer.password_hash || customer.deletedAt) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const valid = await argon2.verify(customer.password_hash, password);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }
    customer.last_login_at = new Date();
    await customer.save();
    return publicCustomer(customer);
  },

  /** Current signed-in customer, scoped to the workspace. */
  async me(workspaceId, customerId) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer || customer.deletedAt) throw new NotFoundError('Customer');
    return publicCustomer(customer);
  },

  /**
   * The signed-in customer's orders for this store, newest first. Matched by
   * email (orders carry contact_email, not a customer FK) within the tenant.
   */
  async listOrders(workspaceId, customerId) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');

    const orders = await Order.findAll({
      where: { workspace_id: workspaceId, contact_email: customer.email },
      order: [['created_at', 'DESC']],
      limit: 50,
    });

    return orders.map((o) => ({
      id: o.id,
      status: o.status,
      total: o.total,
      currency: o.currency,
      created_at: o.created_at ?? o.createdAt,
    }));
  },
};
