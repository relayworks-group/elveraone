import { UniqueConstraintError } from 'sequelize';
import { BLOCK_DATA_SCHEMAS } from '@elvera/shared';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { generateId } from '../../lib/ids.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { storePageRepository } from './store-page.repository.js';

const { StorePageVersion, StorePage } = db;

const SINGLETON_TYPES = new Set(['home', 'cart', 'checkout']);

function rethrowSlugConflict(err, { page_type, slug }) {
  if (err instanceof UniqueConstraintError) {
    const label = slug ? `${page_type}/${slug}` : page_type;
    throw new ConflictError(`A page already exists at ${label}`);
  }
  throw err;
}

function withBlockIds(blocks) {
  return (blocks || []).map((b) => ({
    id: generateId(),
    type: b.type,
    data: b.data,
    ...(b.style ? { style: b.style } : {}),
  }));
}

function findBlockIndex(blocks, blockId) {
  return (blocks || []).findIndex((b) => b.id === blockId);
}

export const storePageService = {
  async list(workspaceId, query) {
    const rows = await storePageRepository.list(workspaceId, query);
    return { data: rows };
  },

  async getById(workspaceId, id) {
    const row = await storePageRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Page');
    return row;
  },

  async create(workspaceId, data) {
    const slug = SINGLETON_TYPES.has(data.page_type) ? '' : data.slug || '';
    if (SINGLETON_TYPES.has(data.page_type)) {
      // For home/cart/checkout the slug is always empty — duplicate request
      // means the page already exists.
      const existing = await storePageRepository.findByTypeSlug(workspaceId, data.page_type, '');
      if (existing) {
        throw new ConflictError(`The ${data.page_type} page already exists; use PATCH to edit it`);
      }
    }
    const seedBlocks = withBlockIds(data.blocks);
    // Atomic: create the page row + its initial Live version + link them.
    // Without the transaction a failure between steps would leave the page
    // with no live version (and visitors would 404).
    try {
      return await sequelize.transaction(async (t) => {
        const page = await StorePage.create(
          {
            workspace_id: workspaceId,
            page_type: data.page_type,
            slug,
            title: data.title || '',
            blocks: seedBlocks,
            is_published: data.is_published ?? true,
          },
          { transaction: t },
        );
        const liveVersion = await StorePageVersion.create(
          {
            workspace_id: workspaceId,
            page_id: page.id,
            name: 'Live',
            status: 'live',
            blocks: seedBlocks,
          },
          { transaction: t },
        );
        await page.update({ live_version_id: liveVersion.id }, { transaction: t });
        return page;
      });
    } catch (err) {
      rethrowSlugConflict(err, { page_type: data.page_type, slug });
    }
  },

  async update(workspaceId, id, data) {
    const page = await this.getById(workspaceId, id);

    const next = {};
    if (data.title !== undefined) next.title = data.title;
    if (data.is_published !== undefined) next.is_published = data.is_published;
    if (data.slug !== undefined) {
      if (SINGLETON_TYPES.has(page.page_type) && data.slug !== '') {
        throw new ValidationError(`Cannot set a slug on a ${page.page_type} page`);
      }
      next.slug = data.slug;
    }
    if (data.blocks !== undefined) {
      // Preserve existing block ids where possible so the editor doesn't
      // lose selection state on save. If the editor included an `id`, trust
      // it; otherwise mint a new one.
      next.blocks = (data.blocks || []).map((b) => ({
        id: b.id && typeof b.id === 'string' ? b.id : generateId(),
        type: b.type,
        data: b.data,
        ...(b.style ? { style: b.style } : {}),
      }));
    }

    try {
      await storePageRepository.update(id, workspaceId, next);
      // Mirror block edits into the live version so the versions table
      // stays the source of truth. Title/slug/is_published are page-level
      // and don't propagate to versions (each version is just blocks).
      if (next.blocks !== undefined && page.live_version_id) {
        await StorePageVersion.update(
          { blocks: next.blocks },
          { where: { id: page.live_version_id, workspace_id: workspaceId } },
        );
      }
    } catch (err) {
      rethrowSlugConflict(err, { page_type: page.page_type, slug: next.slug ?? page.slug });
    }
    return storePageRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const page = await this.getById(workspaceId, id);
    if (SINGLETON_TYPES.has(page.page_type) && page.slug === '') {
      throw new ValidationError(`Cannot delete the default ${page.page_type} page`);
    }
    await storePageRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  // ─── Per-block operations ───

  async appendBlock(workspaceId, pageId, input) {
    const page = await this.getById(workspaceId, pageId);
    const newBlock = { id: generateId(), type: input.type, data: input.data };
    const blocks = [...(page.blocks || []), newBlock];
    await storePageRepository.update(pageId, workspaceId, { blocks });
    return { page: await storePageRepository.findById(pageId, workspaceId), block: newBlock };
  },

  async updateBlock(workspaceId, pageId, blockId, body) {
    const page = await this.getById(workspaceId, pageId);
    const blocks = [...(page.blocks || [])];
    const idx = findBlockIndex(blocks, blockId);
    if (idx === -1) throw new NotFoundError('Block');

    const existing = blocks[idx];
    const dataSchema = BLOCK_DATA_SCHEMAS[existing.type];
    if (!dataSchema) throw new ValidationError(`Unknown block type: ${existing.type}`);
    const parsed = dataSchema.safeParse(body.data);
    if (!parsed.success) {
      throw new ValidationError('Invalid block data', parsed.error.flatten());
    }
    blocks[idx] = { ...existing, data: parsed.data };

    await storePageRepository.update(pageId, workspaceId, { blocks });
    return { page: await storePageRepository.findById(pageId, workspaceId), block: blocks[idx] };
  },

  async removeBlock(workspaceId, pageId, blockId) {
    const page = await this.getById(workspaceId, pageId);
    const blocks = (page.blocks || []).filter((b) => b.id !== blockId);
    if (blocks.length === (page.blocks || []).length) throw new NotFoundError('Block');
    await storePageRepository.update(pageId, workspaceId, { blocks });
    return { id: blockId, deleted: true };
  },

  async reorderBlocks(workspaceId, pageId, blockIds) {
    const page = await this.getById(workspaceId, pageId);
    const current = page.blocks || [];

    // The incoming order must be a permutation of the existing block ids —
    // no inserts, no deletes, no duplicates. Anything else is a client bug.
    const currentIds = new Set(current.map((b) => b.id));
    if (blockIds.length !== current.length || new Set(blockIds).size !== blockIds.length) {
      throw new ValidationError('Reorder list must contain every block id exactly once');
    }
    for (const id of blockIds) {
      if (!currentIds.has(id)) throw new ValidationError(`Unknown block id in reorder: ${id}`);
    }

    const byId = new Map(current.map((b) => [b.id, b]));
    const next = blockIds.map((id) => byId.get(id));
    await storePageRepository.update(pageId, workspaceId, { blocks: next });
    return storePageRepository.findById(pageId, workspaceId);
  },

  // ─── Versions ──────────────────────────────────────────────────────

  async listVersions(workspaceId, pageId) {
    // Ensure the page exists + belongs to the workspace (defence in depth).
    await this.getById(workspaceId, pageId);
    const rows = await StorePageVersion.findAll({
      where: { workspace_id: workspaceId, page_id: pageId },
      order: [
        // Live first, then drafts by recency, then archives.
        [sequelize.literal("FIELD(status, 'live', 'draft', 'archived')"), 'ASC'],
        ['updated_at', 'DESC'],
      ],
    });
    return { data: rows };
  },

  async createVersion(workspaceId, pageId, { name, from_version_id } = {}) {
    const page = await this.getById(workspaceId, pageId);
    const sourceVersionId = from_version_id || page.live_version_id;
    if (!sourceVersionId) {
      throw new ValidationError('Page has no live version to clone from');
    }
    const source = await StorePageVersion.findOne({
      where: { id: sourceVersionId, workspace_id: workspaceId, page_id: pageId },
    });
    if (!source) throw new NotFoundError('Source version');

    const created = await StorePageVersion.create({
      workspace_id: workspaceId,
      page_id: pageId,
      name: name || 'Untitled draft',
      status: 'draft',
      // Deep-clone blocks so subsequent edits don't mutate the source row.
      blocks: JSON.parse(JSON.stringify(source.blocks || [])),
    });
    return created;
  },

  async updateVersion(workspaceId, pageId, versionId, data) {
    const version = await StorePageVersion.findOne({
      where: { id: versionId, workspace_id: workspaceId, page_id: pageId },
    });
    if (!version) throw new NotFoundError('Version');

    const next = {};
    if (data.name !== undefined) next.name = data.name;
    if (data.blocks !== undefined) {
      // Same block-id preservation pattern as the page update.
      next.blocks = (data.blocks || []).map((b) => ({
        id: b.id && typeof b.id === 'string' ? b.id : generateId(),
        type: b.type,
        data: b.data,
        ...(b.style ? { style: b.style } : {}),
      }));
    }
    await version.update(next);

    if (version.status === 'live' && next.blocks !== undefined) {
      await storePageRepository.update(pageId, workspaceId, { blocks: next.blocks });
    }
    return version.reload();
  },

  async publishVersion(workspaceId, pageId, versionId) {
    const page = await this.getById(workspaceId, pageId);
    const target = await StorePageVersion.findOne({
      where: { id: versionId, workspace_id: workspaceId, page_id: pageId },
    });
    if (!target) throw new NotFoundError('Version');
    if (target.status === 'live') {
      // Already live — no-op but still return current state so the editor
      // can move on without erroring.
      return { page, version: target };
    }

    await sequelize.transaction(async (t) => {
      if (page.live_version_id) {
        await StorePageVersion.update(
          { status: 'archived' },
          {
            where: { id: page.live_version_id, workspace_id: workspaceId },
            transaction: t,
          },
        );
      }
      await target.update({ status: 'live' }, { transaction: t });
      await page.update({ live_version_id: target.id, blocks: target.blocks || [] }, { transaction: t });
    });

    return {
      page: await storePageRepository.findById(pageId, workspaceId),
      version: await target.reload(),
    };
  },

  async deleteVersion(workspaceId, pageId, versionId) {
    await this.getById(workspaceId, pageId);
    const version = await StorePageVersion.findOne({
      where: { id: versionId, workspace_id: workspaceId, page_id: pageId },
    });
    if (!version) throw new NotFoundError('Version');
    if (version.status === 'live') {
      throw new ValidationError('Cannot delete the live version. Publish a different version first.');
    }
    await version.destroy();
    return { id: version.id, deleted: true };
  },
};
