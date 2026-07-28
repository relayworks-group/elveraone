import { Router } from 'express';
import {
  UpdateStoreSettingsSchema,
  CreateStorePageSchema,
  UpdateStorePageSchema,
  StorePageQuerySchema,
  AppendBlockSchema,
  UpdateBlockSchema,
  ReorderBlocksSchema,
  CreateStorePageVersionSchema,
  UpdateStorePageVersionSchema,
  SavedSectionCreateSchema,
  SavedSectionUpdateSchema,
  SavedSectionQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { storeSettingsController } from './store-settings.controller.js';
import { storePageController } from './store-page.controller.js';
import { savedSectionController } from './saved-section.controller.js';

const storefrontRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

// ─── Settings (singleton per workspace) ───
storefrontRoutes.get('/settings', storeSettingsController.get);
storefrontRoutes.patch(
  '/settings',
  validate({ body: UpdateStoreSettingsSchema }),
  storeSettingsController.update,
);

// ─── Pages (CRUD) ───
storefrontRoutes.get('/pages', validate({ query: StorePageQuerySchema }), storePageController.list);
storefrontRoutes.post('/pages', validate({ body: CreateStorePageSchema }), storePageController.create);
storefrontRoutes.get('/pages/:id', storePageController.getById);
storefrontRoutes.patch('/pages/:id', validate({ body: UpdateStorePageSchema }), storePageController.update);
storefrontRoutes.delete('/pages/:id', storePageController.remove);

// ─── Individual block CRUD on a page ───
// Blocks live in a JSON column; these endpoints mutate the array in-place
// so a page edit doesn't require shipping the whole blocks array.
storefrontRoutes.post(
  '/pages/:id/blocks',
  validate({ body: AppendBlockSchema }),
  storePageController.appendBlock,
);
storefrontRoutes.put(
  '/pages/:id/blocks/reorder',
  validate({ body: ReorderBlocksSchema }),
  storePageController.reorderBlocks,
);
storefrontRoutes.patch(
  '/pages/:id/blocks/:blockId',
  validate({ body: UpdateBlockSchema }),
  storePageController.updateBlock,
);
storefrontRoutes.delete('/pages/:id/blocks/:blockId', storePageController.removeBlock);

// ─── Page versions ───
// Each page has one 'live' version + zero or more drafts. Publish promotes
// a draft to live (and archives the previous live) atomically.
storefrontRoutes.get('/pages/:id/versions', storePageController.listVersions);
storefrontRoutes.post(
  '/pages/:id/versions',
  validate({ body: CreateStorePageVersionSchema }),
  storePageController.createVersion,
);
storefrontRoutes.patch(
  '/pages/:id/versions/:vid',
  validate({ body: UpdateStorePageVersionSchema }),
  storePageController.updateVersion,
);
storefrontRoutes.post('/pages/:id/versions/:vid/publish', storePageController.publishVersion);
storefrontRoutes.delete('/pages/:id/versions/:vid', storePageController.deleteVersion);

// ─── Saved / reusable sections ───
// A named section the merchant can drop into any page. /instantiate hands
// back a fresh clone with new ids (clone semantics — the copy on a page is
// independent of the saved original).
storefrontRoutes.get(
  '/sections',
  validate({ query: SavedSectionQuerySchema }),
  savedSectionController.list,
);
storefrontRoutes.post(
  '/sections',
  validate({ body: SavedSectionCreateSchema }),
  savedSectionController.create,
);
storefrontRoutes.post('/sections/:id/instantiate', savedSectionController.instantiate);
storefrontRoutes.patch(
  '/sections/:id',
  validate({ body: SavedSectionUpdateSchema }),
  savedSectionController.rename,
);
storefrontRoutes.delete('/sections/:id', savedSectionController.remove);

export { storefrontRoutes };
