/**
 * Inventory listing (Jira 3.4). The stock view lists every product the
 * workspace is tracking inventory for — independent of storefront channel
 * visibility, since a tracked product can be hidden/unpublished and still
 * needs its stock managed. Untracked products are out of scope.
 */
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Product } = db;

beforeEach(resetDb);
afterAll(closeConnections);

async function makeProduct(wsId, over = {}) {
  return Product.create({ workspace_id: wsId, name: 'Product', price: 10, ...over });
}

describe('inventory listing (Jira 3.4)', () => {
  test('lists tracked products regardless of channel visibility; excludes untracked', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    // Tracked but hidden on every channel — must still appear in inventory.
    await makeProduct(ws.id, {
      name: 'Hidden Tracked',
      track_inventory: true,
      stock_quantity: 3,
      visible_website: false,
      visible_pos: false,
      visible_wholesale: false,
    });
    // Tracked and visible — appears.
    await makeProduct(ws.id, {
      name: 'Visible Tracked',
      track_inventory: true,
      stock_quantity: 8,
      visible_website: true,
    });
    // Not tracked — excluded from the stock view.
    await makeProduct(ws.id, { name: 'Untracked', track_inventory: false, visible_website: true });

    const res = await agent.get('/v1/inventory').set('X-Workspace-Id', ws.id).expect(200);
    const names = res.body.data.map((r) => r.name).sort();
    expect(names).toEqual(['Hidden Tracked', 'Visible Tracked']);
  });

  test('low_stock_only filters to products at or below their reorder threshold', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeProduct(ws.id, {
      name: 'Low',
      track_inventory: true,
      stock_quantity: 2,
      low_stock_threshold: 5,
    });
    await makeProduct(ws.id, {
      name: 'Healthy',
      track_inventory: true,
      stock_quantity: 50,
      low_stock_threshold: 5,
    });

    const res = await agent
      .get('/v1/inventory?low_stock_only=true')
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    expect(res.body.data.map((r) => r.name)).toEqual(['Low']);
  });

  test('inventory is workspace-isolated', async () => {
    const a = await createUser();
    const wsA = await createWorkspace(a.agent);
    await makeProduct(wsA.id, { name: 'A-stock', track_inventory: true, stock_quantity: 5 });

    const b = await createUser();
    const wsB = await createWorkspace(b.agent);

    const res = await b.agent.get('/v1/inventory').set('X-Workspace-Id', wsB.id).expect(200);
    expect(res.body.data).toHaveLength(0);
  });
});
