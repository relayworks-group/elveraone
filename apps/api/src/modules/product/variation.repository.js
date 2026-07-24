import { db } from '../../db/models/index.js';

const { ProductVariation } = db;

export const variationRepository = {
  async listByProduct(workspaceId, productId) {
    return ProductVariation.findAll({
      where: { workspace_id: workspaceId, product_id: productId },
      order: [
        ['created_at', 'ASC'],
        ['id', 'ASC'],
      ],
    });
  },

  async findById(id, workspaceId) {
    return ProductVariation.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findBySku(workspaceId, sku) {
    return ProductVariation.findOne({ where: { workspace_id: workspaceId, sku } });
  },

  async create(data) {
    return ProductVariation.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await ProductVariation.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return ProductVariation.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async countByProduct(workspaceId, productId) {
    return ProductVariation.count({
      where: { workspace_id: workspaceId, product_id: productId },
    });
  },
};
