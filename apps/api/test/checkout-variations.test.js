/**
 * Storefront ↔ catalogue connection: variation-aware pricing.
 *
 * Money rules under test (CLAUDE.md requires tests for anything touching
 * money):
 *   - Public product detail exposes active variations, never stock counts.
 *   - visible_website=false products are hidden from the whole public surface.
 *   - Checkout prices a variation line from the VARIATION row (sale_price
 *     preferred), snapshots variation_id/name on the order item, and
 *     decrements the variation's own stock pool — not the parent product's.
 *   - A variation_id that doesn't belong to the line's product is rejected.
 *   - Discount validation prices variation lines identically to checkout.
 *
 * Stripe is intentionally unconfigured in tests: the checkout endpoint
 * creates the Order + items + stock decrement first, then fails with 503
 * stripe_failed — which lets us assert every DB effect without Stripe.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Order, OrderItem, Product, ProductVariation, Workspace, DiscountCode, Customer } = db;

async function resetCommerceTables() {
  // Children of products/workspaces that resetDb() doesn't clear.
  for (const t of ['order_items', 'orders', 'product_variations', 'discount_codes', 'customers']) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}

async function setupStore() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  const workspace = await Workspace.findByPk(ws.id);
  // Mark the store Connect-onboarded so checkout passes the payment-routing
  // gate (ADR 0001) and reaches the Stripe call — which fails without a key,
  // giving the `stripe_failed` these tests assert.
  await workspace.update({ stripe_account_id: 'acct_test', stripe_charges_enabled: true });

  const productRes = await agent
    .post('/v1/products')
    .set('X-Workspace-Id', ws.id)
    .send({
      name: 'Trail Tee',
      price: 50,
      track_inventory: true,
      stock_quantity: 3,
      has_variations: true,
      variation_type: 'size',
      visible_website: true,
    })
    .expect(201);
  const product = productRes.body.data;

  const variationRes = await agent
    .post(`/v1/products/${product.id}/variations`)
    .set('X-Workspace-Id', ws.id)
    .send({ name: 'Large', size: 'L', price: 60, sale_price: 55, stock_quantity: 10 })
    .expect(201);
  const variation = variationRes.body.data;

  return { agent, ws, slug: workspace.slug, product, variation };
}

const ADDRESS = { line1: '1 Test St', city: 'Sydney', postcode: '2000', country: 'AU' };

beforeEach(resetCommerceTables);
afterAll(closeConnections);

describe('public catalogue projection', () => {
  test('product detail exposes variations with availability bit, never quantities', async () => {
    const { slug, product, variation } = await setupStore();

    const res = await request(app)
      .get(`/v1/public/products/${product.id}`)
      .set('X-Storefront-Slug', slug)
      .expect(200);

    const p = res.body.data;
    expect(p.variations).toHaveLength(1);
    expect(p.variations[0]).toMatchObject({
      id: variation.id,
      name: 'Large',
      size: 'L',
      in_stock: true,
    });
    expect(Number(p.variations[0].price)).toBe(60);
    expect(Number(p.variations[0].sale_price)).toBe(55);
    expect(p.variations[0].stock_quantity).toBeUndefined();
    expect(p.stock_quantity).toBeUndefined();
  });

  test('visible_website=false hides a product from list and detail', async () => {
    const { agent, ws, slug } = await setupStore();
    const hiddenRes = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'POS Only', price: 9, visible_website: false })
      .expect(201);
    const hidden = hiddenRes.body.data;

    const list = await request(app).get('/v1/public/products').set('X-Storefront-Slug', slug).expect(200);
    expect(list.body.data.map((p) => p.id)).not.toContain(hidden.id);

    await request(app).get(`/v1/public/products/${hidden.id}`).set('X-Storefront-Slug', slug).expect(404);
  });
});

describe('checkout with variations', () => {
  test('variation line: priced from variation sale_price, variation stock decremented', async () => {
    const { slug, product, variation } = await setupStore();

    // Stripe is unconfigured → 503 AFTER the order + stock write.
    const res = await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-variation-checkout-1')
      .send({
        lines: [{ product_id: product.id, variation_id: variation.id, qty: 2 }],
        contact: { email: 'shopper@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);
    expect(res.body.error.code).toBe('stripe_failed');

    const order = await Order.findOne({ where: { contact_email: 'shopper@example.com' } });
    expect(order).toBeTruthy();
    expect(order.status).toBe('failed'); // marked failed when Stripe is down
    expect(Number(order.subtotal)).toBe(110); // 2 × $55 variation sale price, not 2 × $50 base

    const item = await OrderItem.findOne({ where: { order_id: order.id } });
    expect(item.variation_id).toBe(variation.id);
    expect(item.variation_name).toBe('Large');
    expect(item.product_name).toBe('Trail Tee — Large');
    expect(Number(item.unit_price)).toBe(55);

    // Variation pool decremented; base product pool untouched.
    const v = await ProductVariation.findByPk(variation.id);
    expect(v.stock_quantity).toBe(8);
    const p = await Product.findByPk(product.id);
    expect(p.stock_quantity).toBe(3);
  });

  test('sale_price of 0 is treated as no sale — charged at the regular price', async () => {
    const { agent, ws, slug } = await setupStore();
    // A product with sale_price explicitly 0 (no discount, stored as 0 not null).
    const res = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Plain Cap', price: 10, sale_price: 0, visible_website: true })
      .expect(201);
    const cap = res.body.data;

    const checkout = await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-zero-sale-price-1')
      .send({
        lines: [{ product_id: cap.id, qty: 1 }],
        contact: { email: 'cap@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);
    expect(checkout.body.error.code).toBe('stripe_failed');

    const order = await Order.findOne({ where: { contact_email: 'cap@example.com' } });
    expect(Number(order.subtotal)).toBe(10); // not 0 — sale_price 0 must not zero the price
    expect(Number(order.total)).toBe(10);
    const item = await OrderItem.findOne({ where: { order_id: order.id } });
    expect(Number(item.unit_price)).toBe(10);
  });

  test('automatic free-gift discount: adds the gift as a $0 line when spend ≥ threshold', async () => {
    const { agent, ws, slug } = await setupStore();
    const main = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Jacket', price: 20, visible_website: true })
        .expect(201)
    ).body.data;
    const gift = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Sticker', price: 5, visible_website: true })
        .expect(201)
    ).body.data;

    // Automatic (no code) free gift once the cart hits $15.
    await DiscountCode.create({
      workspace_id: ws.id,
      code: 'AUTOGIFT',
      type: 'free_gift',
      value: 0,
      minimum_order: 15,
      trigger: 'automatic',
      is_active: true,
      gift_product_ids: [gift.id],
      gift_quantity: 1,
    });

    const res = await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-auto-gift-1')
      .send({
        lines: [{ product_id: main.id, qty: 1 }], // $20 ≥ $15
        contact: { email: 'gift@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);
    expect(res.body.error.code).toBe('stripe_failed');

    const order = await Order.findOne({ where: { contact_email: 'gift@example.com' } });
    expect(Number(order.total)).toBe(20); // gift is free — total unchanged
    expect(order.discount_code_id).toBeTruthy(); // the automatic discount was recorded

    const items = await OrderItem.findAll({ where: { order_id: order.id } });
    expect(items).toHaveLength(2); // main + gift
    const giftItem = items.find((i) => i.product_id === gift.id);
    expect(giftItem).toBeTruthy();
    expect(Number(giftItem.unit_price)).toBe(0);
    expect(Number(giftItem.line_total)).toBe(0);
  });

  test('automatic percentage discount auto-applies to the order (no code entered)', async () => {
    const { agent, ws, slug } = await setupStore();
    const main = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Jacket', price: 100, visible_website: true })
        .expect(201)
    ).body.data;
    await DiscountCode.create({
      workspace_id: ws.id,
      code: 'AUTO10',
      type: 'percentage',
      value: 10,
      trigger: 'automatic',
      is_active: true,
    });

    await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-auto-pct-1')
      .send({
        lines: [{ product_id: main.id, qty: 1 }],
        contact: { email: 'pct@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);

    const order = await Order.findOne({ where: { contact_email: 'pct@example.com' } });
    expect(Number(order.discount_amount)).toBe(10); // 10% of $100
    expect(order.discount_code_id).toBeTruthy();
  });

  test('automatic BOGO discount: buy two, the cheaper is free', async () => {
    const { agent, ws, slug } = await setupStore();
    const main = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Mug', price: 20, visible_website: true })
        .expect(201)
    ).body.data;
    await DiscountCode.create({
      workspace_id: ws.id,
      code: 'BOGO',
      type: 'bogo',
      value: 0,
      trigger: 'automatic',
      is_active: true,
    });

    await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-bogo-1')
      .send({
        lines: [{ product_id: main.id, qty: 2 }], // buy 2 → 1 free
        contact: { email: 'bogo@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);

    const order = await Order.findOne({ where: { contact_email: 'bogo@example.com' } });
    expect(Number(order.discount_amount)).toBe(20); // one $20 mug free
    expect(order.discount_code_id).toBeTruthy();
  });

  test('automatic free-gift: no gift when the cart is below the threshold', async () => {
    const { agent, ws, slug } = await setupStore();
    const main = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Cap', price: 10, visible_website: true })
        .expect(201)
    ).body.data;
    const gift = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Sticker', price: 5, visible_website: true })
        .expect(201)
    ).body.data;
    await DiscountCode.create({
      workspace_id: ws.id,
      code: 'AUTOGIFT2',
      type: 'free_gift',
      value: 0,
      minimum_order: 15,
      trigger: 'automatic',
      is_active: true,
      gift_product_ids: [gift.id],
      gift_quantity: 1,
    });

    await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-auto-gift-2')
      .send({
        lines: [{ product_id: main.id, qty: 1 }], // $10 < $15
        contact: { email: 'nogift@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(503);

    const order = await Order.findOne({ where: { contact_email: 'nogift@example.com' } });
    const items = await OrderItem.findAll({ where: { order_id: order.id } });
    expect(items).toHaveLength(1); // no gift added
    expect(order.discount_code_id).toBeFalsy();
  });

  test('marketing opt-in upserts a consented CRM contact; no opt-in creates none', async () => {
    const { agent, ws, slug } = await setupStore();
    const main = (
      await agent
        .post('/v1/products')
        .set('X-Workspace-Id', ws.id)
        .send({ name: 'Tee', price: 20, visible_website: true })
        .expect(201)
    ).body.data;

    // Opt-in → CRM contact created with consent.
    await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-optin-1')
      .send({
        lines: [{ product_id: main.id, qty: 1 }],
        contact: { email: 'yes@example.com', name: 'Yes Please', phone: '+61400000000' },
        shipping_address: ADDRESS,
        marketing_opt_in: true,
      })
      .expect(503);
    const consented = await Customer.findOne({ where: { workspace_id: ws.id, email: 'yes@example.com' } });
    expect(consented).toBeTruthy();
    expect(consented.marketing_consent).toBe(true);
    expect(consented.marketing_consent_source).toBe('checkout');
    expect(consented.marketing_consent_at).toBeTruthy();
    expect(consented.phone).toBe('+61400000000');

    // No opt-in → no contact created from the order.
    await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-optin-2')
      .send({
        lines: [{ product_id: main.id, qty: 1 }],
        contact: { email: 'no@example.com' },
        shipping_address: ADDRESS,
        marketing_opt_in: false,
      })
      .expect(503);
    const notConsented = await Customer.findOne({ where: { workspace_id: ws.id, email: 'no@example.com' } });
    expect(notConsented).toBeNull();
  });

  test('variation stock gates the purchase even when base stock is plentiful', async () => {
    const { agent, ws, slug, product, variation } = await setupStore();
    await agent
      .patch(`/v1/products/${product.id}/variations/${variation.id}`)
      .set('X-Workspace-Id', ws.id)
      .send({ stock_quantity: 1 })
      .expect(200);

    const res = await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-variation-stock-1')
      .send({
        lines: [{ product_id: product.id, variation_id: variation.id, qty: 2 }],
        contact: { email: 'greedy@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(422);
    expect(res.body.error.details.reason).toBe('out_of_stock');
    expect(await Order.count()).toBe(0);
  });

  test('a variation belonging to a different product is rejected', async () => {
    const { agent, ws, slug, product } = await setupStore();
    const otherRes = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Other Product', price: 10, has_variations: true, variation_type: 'size' })
      .expect(201);
    const foreignVariationRes = await agent
      .post(`/v1/products/${otherRes.body.data.id}/variations`)
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Small', size: 'S', price: 12 })
      .expect(201);

    const res = await request(app)
      .post(`/v1/public/stores/${slug}/checkout-sessions`)
      .set('Idempotency-Key', 'test-variation-mismatch-1')
      .send({
        lines: [{ product_id: product.id, variation_id: foreignVariationRes.body.data.id, qty: 1 }],
        contact: { email: 'attacker@example.com' },
        shipping_address: ADDRESS,
      })
      .expect(422);
    expect(res.body.error.details.reason).toBe('product_unavailable');
    expect(await Order.count()).toBe(0);
  });
});

describe('discount validation with variations', () => {
  test('percentage discount applies to the variation price, matching checkout', async () => {
    const { agent, ws, slug, product, variation } = await setupStore();
    await agent
      .post('/v1/discount-codes')
      .set('X-Workspace-Id', ws.id)
      .send({ code: 'SAVE10', type: 'percentage', value: 10 })
      .expect(201);

    const res = await request(app)
      .post(`/v1/public/stores/${slug}/discount-codes/validate`)
      .send({
        code: 'SAVE10',
        lines: [{ product_id: product.id, variation_id: variation.id, qty: 1 }],
      })
      .expect(200);

    expect(res.body.data.valid).toBe(true);
    // 10% of the $55 variation sale price — not the $50 base price.
    expect(Number(res.body.data.discount_amount)).toBe(5.5);
  });
});
