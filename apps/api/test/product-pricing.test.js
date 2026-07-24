/**
 * BUG-101 — a product with no sale price must not render as a $0 sale.
 * Empty / zero sale_price normalises to null end-to-end, so the storefront
 * never treats it as a discount.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

async function resetAll() {
  await sequelize.query('DELETE FROM product_variations');
  await sequelize.query('DELETE FROM products');
  await resetDb();
}
beforeEach(resetAll);
afterAll(closeConnections);

describe('product sale_price normalisation', () => {
  test('an empty sale price is stored and projected as null, not 0', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const { slug } = await db.Workspace.findByPk(ws.id);

    const created = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Plain Tee', price: 10, sale_price: '', visible_website: true })
      .expect(201);
    expect(created.body.data.sale_price).toBeNull();

    // Public detail + list never expose a 0 sale price.
    const detail = await request(app)
      .get(`/v1/public/products/${created.body.data.id}`)
      .set('X-Storefront-Slug', slug)
      .expect(200);
    expect(detail.body.data.sale_price).toBeNull();
    expect(Number(detail.body.data.price)).toBe(10);
  });

  test('an explicit zero sale price is treated as "no sale"', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const created = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Zero Sale', price: 25, sale_price: 0 })
      .expect(201);
    expect(created.body.data.sale_price).toBeNull();
  });
});
