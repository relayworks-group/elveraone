import { evaluateSegmentCriteria } from '@elvera/shared';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { customerRepository } from './customer.repository.js';
import { segmentRepository, encodeCursor } from './segment.repository.js';

export const segmentService = {
  async list(workspaceId, query) {
    const { q, kind, cursor, limit } = query;
    const rows = await segmentRepository.list(workspaceId, { q, kind, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await segmentRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Segment');
    return row;
  },

  async create(workspaceId, data) {
    // Static segments never store criteria; dynamic ones ignore any member list.
    const payload = { ...data, workspace_id: workspaceId };
    if (payload.kind === 'static') payload.criteria = null;
    return segmentRepository.create(payload);
  },

  async update(workspaceId, id, data) {
    const existing = await segmentRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Segment');
    const next = { ...data };
    if (next.kind === 'static') next.criteria = null;
    await segmentRepository.update(id, workspaceId, next);
    return segmentRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const existing = await segmentRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Segment');
    await segmentRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  /**
   * Resolve a segment's members to full customer rows.
   *   static  → the explicit join-table membership.
   *   dynamic → every workspace customer filtered by the criteria helper
   *             (shared with the client-side preview).
   */
  async resolveMembers(workspaceId, segment) {
    if (!segment) return [];
    if (segment.kind === 'static') {
      const ids = await segmentRepository.listMemberCustomerIds(segment.id, workspaceId);
      return customerRepository.listByIds(workspaceId, ids);
    }
    const all = await customerRepository.listAll(workspaceId);
    return all.filter((c) => evaluateSegmentCriteria(c, segment.criteria));
  },

  /** Member customer ids for a segment id (throws if the segment is gone). */
  async resolveMemberIds(workspaceId, segmentId) {
    const segment = await this.getById(workspaceId, segmentId);
    const members = await this.resolveMembers(workspaceId, segment);
    return members.map((c) => c.id);
  },

  /** Count of members — used by the editor preview. */
  async previewCount(workspaceId, id) {
    const segment = await this.getById(workspaceId, id);
    const members = await this.resolveMembers(workspaceId, segment);
    return { count: members.length };
  },

  /** Full member customer rows — used by the static-segment member manager. */
  async listMembers(workspaceId, id) {
    const segment = await this.getById(workspaceId, id);
    return this.resolveMembers(workspaceId, segment);
  },

  async addMembers(workspaceId, id, customerIds) {
    const segment = await this.getById(workspaceId, id);
    if (segment.kind !== 'static') {
      throw new ValidationError('Members can only be managed on static segments');
    }
    // Only add customers that actually belong to this workspace.
    const valid = await customerRepository.listByIds(workspaceId, customerIds);
    const validIds = valid.map((c) => c.id);
    if (validIds.length === 0) throw new ValidationError('No valid customers to add');
    await segmentRepository.addMembers(workspaceId, id, validIds);
    return { added: validIds.length };
  },

  async removeMembers(workspaceId, id, customerIds) {
    const segment = await this.getById(workspaceId, id);
    if (segment.kind !== 'static') {
      throw new ValidationError('Members can only be managed on static segments');
    }
    const removed = await segmentRepository.removeMembers(workspaceId, id, customerIds);
    return { removed };
  },
};
