import { UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { productRepository } from './product.repository.js';
import { variationRepository } from './variation.repository.js';

function deriveName({ name, size, color }) {
  if (name && name.trim()) return name.trim();
  return [size, color].filter(Boolean).join(' / ');
}

// The (workspace_id, sku) unique index on product_variations is the only
// unique key on the table, so any UniqueConstraintError with an sku in the
// request is by elimination a SKU collision. Don't rely on `err.fields` —
// Sequelize sometimes reports the index name instead of the column name.
function rethrowSkuConflict(err, sku) {
  if (err instanceof UniqueConstraintError && sku) {
    throw new ConflictError(`A SKU "${sku}" already exists in this workspace`);
  }
  throw err;
}

async function loadParentOrThrow(workspaceId, productId) {
  const product = await productRepository.findById(productId, workspaceId);
  if (!product) throw new NotFoundError('Product');
  return product;
}

export const variationService = {
  async list(workspaceId, productId) {
    await loadParentOrThrow(workspaceId, productId);
    return variationRepository.listByProduct(workspaceId, productId);
  },

  async getById(workspaceId, productId, variationId) {
    await loadParentOrThrow(workspaceId, productId);
    const variation = await variationRepository.findById(variationId, workspaceId);
    if (!variation || variation.product_id !== productId) throw new NotFoundError('Variation');
    return variation;
  },

  async create(workspaceId, productId, data) {
    const product = await loadParentOrThrow(workspaceId, productId);

    if (data.sku) {
      const existing = await variationRepository.findBySku(workspaceId, data.sku);
      if (existing) {
        throw new ConflictError(`A SKU "${data.sku}" already exists in this workspace`);
      }
    }

    const name = deriveName(data);
    if (!name) {
      // Caught earlier by zod for plain creates, but defensive — also covers
      // missing size/color after derivation.
      throw new ConflictError('Variation needs a size, color, or explicit name');
    }

    try {
      const created = await variationRepository.create({
        ...data,
        name,
        product_id: productId,
        workspace_id: workspaceId,
      });

      // If this is the parent's first variation, flip has_variations on the
      // product so the storefront knows to render the picker.
      if (!product.has_variations) {
        await productRepository.update(productId, workspaceId, { has_variations: true });
      }
      return created;
    } catch (err) {
      rethrowSkuConflict(err, data.sku);
    }
  },

  async update(workspaceId, productId, variationId, data) {
    await loadParentOrThrow(workspaceId, productId);

    const variation = await variationRepository.findById(variationId, workspaceId);
    if (!variation || variation.product_id !== productId) throw new NotFoundError('Variation');

    if (data.sku && data.sku !== variation.sku) {
      const collision = await variationRepository.findBySku(workspaceId, data.sku);
      if (collision && collision.id !== variationId) {
        throw new ConflictError(`A SKU "${data.sku}" already exists in this workspace`);
      }
    }

    // If the caller is changing size/color but not the display name, re-derive
    // it so the row stays in sync.
    const next = { ...data };
    if (next.name == null && (next.size !== undefined || next.color !== undefined)) {
      next.name = deriveName({
        name: variation.name,
        size: next.size ?? variation.size,
        color: next.color ?? variation.color,
      });
    }

    try {
      await variationRepository.update(variationId, workspaceId, next);
    } catch (err) {
      rethrowSkuConflict(err, data.sku);
    }
    return variationRepository.findById(variationId, workspaceId);
  },

  async remove(workspaceId, productId, variationId) {
    await loadParentOrThrow(workspaceId, productId);

    const variation = await variationRepository.findById(variationId, workspaceId);
    if (!variation || variation.product_id !== productId) throw new NotFoundError('Variation');

    await variationRepository.softDelete(variationId, workspaceId);

    // If we just deleted the last variation, flip has_variations back off so
    // the storefront stops trying to render an empty picker.
    const remaining = await variationRepository.countByProduct(workspaceId, productId);
    if (remaining === 0) {
      await productRepository.update(productId, workspaceId, {
        has_variations: false,
        variation_type: null,
      });
    }

    return { id: variationId, deleted: true };
  },
};
