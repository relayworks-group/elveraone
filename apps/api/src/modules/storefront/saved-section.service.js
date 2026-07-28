import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { generateId } from '../../lib/ids.js';
import { savedSectionRepository } from './saved-section.repository.js';

// Per-workspace cap — a library, not a dumping ground. Well above what a
// storefront realistically needs, low enough that a runaway client can't
// fill the table.
const MAX_SAVED_SECTIONS = 200;

/**
 * Strip node ids before storing. A saved section is a template, not a
 * placed node: ids are minted fresh on every insert (see cloneForInsert)
 * so two pages using the same saved section never collide.
 */
function stripIds(section) {
  const { id: _id, ...rest } = section;
  const out = { ...rest };
  if (Array.isArray(section.blocks)) {
    out.blocks = section.blocks.map(({ id: _blockId, ...b }) => b);
  }
  // Columns hold their children one level down, under settings.cols.
  if (Array.isArray(section.settings?.cols)) {
    out.settings = {
      ...section.settings,
      cols: section.settings.cols.map((col) => ({
        ...col,
        blocks: (col.blocks || []).map(({ id: _blockId, ...b }) => b),
      })),
    };
  }
  return out;
}

/**
 * Deep-clone a stored section and mint fresh ids at every level. This is
 * what makes insertion "clone semantics": the copy on the page and the
 * saved original share no identity, so editing one cannot touch the other.
 */
export function cloneForInsert(section) {
  const copy = structuredClone(section);
  copy.id = generateId();
  if (Array.isArray(copy.blocks)) {
    copy.blocks = copy.blocks.map((b) => ({ ...b, id: generateId() }));
  }
  if (Array.isArray(copy.settings?.cols)) {
    copy.settings.cols = copy.settings.cols.map((col) => ({
      ...col,
      blocks: (col.blocks || []).map((b) => ({ ...b, id: generateId() })),
    }));
  }
  return copy;
}

export const savedSectionService = {
  async list(workspaceId, query) {
    const rows = await savedSectionRepository.list(workspaceId, query, MAX_SAVED_SECTIONS);
    return { data: rows };
  },

  async create(workspaceId, { name, section }) {
    const count = await savedSectionRepository.count(workspaceId);
    if (count >= MAX_SAVED_SECTIONS) {
      throw new ValidationError(
        `You can save up to ${MAX_SAVED_SECTIONS} sections — delete one you no longer use`,
      );
    }
    return savedSectionRepository.create({
      workspace_id: workspaceId,
      name,
      section_type: section.type,
      section: stripIds(section),
    });
  },

  async rename(workspaceId, id, { name }) {
    const row = await savedSectionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Saved section');
    await row.update({ name });
    return row;
  },

  async remove(workspaceId, id) {
    const row = await savedSectionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Saved section');
    await row.destroy();
    return { id, deleted: true };
  },

  /**
   * Return an insertable copy. The editor drops this straight into its
   * working document; ids are real ULIDs so the section survives a save
   * without the tmp- → ULID re-mint that would change selection state.
   */
  async instantiate(workspaceId, id) {
    const row = await savedSectionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Saved section');
    return cloneForInsert(row.section);
  },
};
