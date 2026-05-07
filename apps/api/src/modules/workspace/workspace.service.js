import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { slugify } from '@elvera/shared/helpers';
import { workspaceRepository } from './workspace.repository.js';

const TRIAL_DAYS = 30;

export const workspaceService = {
  /**
   * Create a new workspace atomically:
   *  1. Workspace row (name, slug, plan=trial, trial_ends_at)
   *  2. WorkspaceMember row (user as owner)
   *  3. BusinessSettings row
   *  4. Update user.current_workspace_id
   *
   * Owner is always req.userId from the session — never from the body.
   * Wrapped in a transaction — failure rolls back everything.
   */
  async create(userId, data) {
    const { business_name, abn, currency, timezone, accounting_basis, is_gst_registered, has_staff } = data;

    // Generate unique slug (append random suffix if collision)
    let slug = slugify(business_name);
    const existing = await workspaceRepository.findBySlug(slug);
    if (existing) {
      slug = `${slug}-${generateId().slice(-6).toLowerCase()}`;
    }

    const workspaceId = generateId();
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

    const result = await db.sequelize.transaction(async (transaction) => {
      const workspace = await workspaceRepository.createWithOwner({
        workspaceData: {
          id: workspaceId,
          name: business_name,
          slug,
          plan: 'trial',
          trial_ends_at: trialEndsAt,
        },
        memberData: {
          id: generateId(),
          workspace_id: workspaceId,
          user_id: userId,
          role: 'owner',
        },
        settingsData: {
          id: generateId(),
          workspace_id: workspaceId,
          business_name,
          abn: abn || null,
          currency,
          timezone,
          accounting_basis,
          is_gst_registered,
          has_staff,
        },
        userId,
        transaction,
      });

      return workspace;
    });

    // Return full workspace with settings
    return workspaceRepository.findById(result.id);
  },

  /**
   * Switch workspace: verify membership, update user.current_workspace_id.
   */
  async switchWorkspace(userId, workspaceId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) throw new NotFoundError('Workspace');

    const membership = await workspaceRepository.findMembership(workspaceId, userId);
    if (!membership) throw new ForbiddenError('Not a member of this workspace');

    await workspaceRepository.updateCurrentWorkspace(userId, workspaceId);

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        plan: workspace.plan,
      },
      role: membership.role,
    };
  },

  async listForUser(userId) {
    return workspaceRepository.listByUserId(userId);
  },
};
