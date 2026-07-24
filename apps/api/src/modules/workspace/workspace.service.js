import { randomBytes } from 'node:crypto';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { slugify } from '@elvera/shared/helpers';
import { workspaceRepository } from './workspace.repository.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildWorkspaceInviteEmail } from '../../emails/workspace-invite.js';
import { buildWorkspaceReadyEmail } from '../../emails/workspace-ready.js';
import { enqueueOnboardingDrip, cancelOnboardingDrip } from '../../queues/onboarding.queue.js';

const TRIAL_DAYS = 30;
const INVITE_EXPIRY_DAYS = 7;
const ROLE_HIERARCHY = { viewer: 0, member: 1, admin: 2, owner: 3 };

export const workspaceService = {
  // ─── Workspace CRUD ───

  async create(userId, data) {
    const { business_name, abn, currency, timezone, accounting_basis, is_gst_registered, has_staff } = data;

    let slug = slugify(business_name);
    const existing = await workspaceRepository.findBySlug(slug);
    if (existing) {
      slug = `${slug}-${generateId().slice(-6).toLowerCase()}`;
    }

    const workspaceId = generateId();
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

    const result = await db.sequelize.transaction(async (transaction) => {
      return workspaceRepository.createWithOwner({
        workspaceData: {
          id: workspaceId,
          name: business_name,
          slug,
          plan: 'trial',
          trial_ends_at: trialEndsAt,
        },
        memberData: { id: generateId(), workspace_id: workspaceId, user_id: userId, role: 'owner' },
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
    });

    // Send "workspace ready" email (non-blocking)
    const user = await db.User.findByPk(userId, { attributes: ['name', 'email'] });
    if (user) {
      const loginUrl = `${config.corsAllowlist[0]}/login`;
      const content = buildWorkspaceReadyEmail({
        name: user.name,
        businessName: business_name,
        loginUrl,
      });
      sendEmail({ to: user.email, ...content, trackClicks: false }).catch(() => {}); // fire and forget

      // Schedule the onboarding drip (day 1/3/7). Non-blocking; the worker
      // stops the series if the user upgrades before a step fires.
      enqueueOnboardingDrip({
        workspace_id: workspaceId,
        user_id: userId,
        email: user.email,
        name: user.name,
        business_name,
      }).catch((err) => logger.warn({ err: err.message }, 'Failed to enqueue onboarding drip'));
    }

    return workspaceRepository.findById(result.id);
  },

  async updateWorkspace(workspaceId, fields) {
    const updated = await workspaceRepository.updateWorkspace(workspaceId, fields);
    if (!updated) throw new ValidationError('No valid fields to update');
    // Leaving the trial (upgrade) ends the onboarding drip early.
    if (fields.plan && fields.plan !== 'trial') {
      cancelOnboardingDrip(workspaceId).catch(() => {});
    }
    return workspaceRepository.findById(workspaceId);
  },

  // ─── Business Settings ───

  async getBusinessSettings(workspaceId) {
    const settings = await workspaceRepository.getBusinessSettings(workspaceId);
    if (!settings) throw new NotFoundError('Business settings');
    return settings;
  },

  async updateBusinessSettings(workspaceId, data) {
    const settings = await workspaceRepository.getBusinessSettings(workspaceId);
    if (!settings) throw new NotFoundError('Business settings');

    // Also sync workspace.name if business_name changed
    if (data.business_name && data.business_name !== settings.business_name) {
      await db.Workspace.update({ name: data.business_name }, { where: { id: workspaceId } });
    }

    await workspaceRepository.updateBusinessSettings(workspaceId, data);
    return workspaceRepository.getBusinessSettings(workspaceId);
  },

  async switchWorkspace(userId, workspaceId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) throw new NotFoundError('Workspace');

    const membership = await workspaceRepository.findMembership(workspaceId, userId);
    if (!membership) throw new ForbiddenError('Not a member of this workspace');

    await workspaceRepository.updateCurrentWorkspace(userId, workspaceId);

    return {
      workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug, plan: workspace.plan },
      role: membership.role,
    };
  },

  async listForUser(userId) {
    return workspaceRepository.listByUserId(userId);
  },

  // ─── Members ───

  async listMembers(workspaceId) {
    const members = await workspaceRepository.listMembers(workspaceId);
    return members.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      role: m.role,
      joined_at: m.created_at ?? m.createdAt,
      user: m.User ? { id: m.User.id, email: m.User.email, name: m.User.name } : null,
    }));
  },

  async changeRole(workspaceId, memberId, newRole, actorRole) {
    const member = await db.WorkspaceMember.findOne({
      where: { id: memberId, workspace_id: workspaceId },
    });
    if (!member) throw new NotFoundError('Member');

    // Cannot change owner role
    if (member.role === 'owner') {
      throw new ForbiddenError("Cannot change the owner's role");
    }

    // Actor must outrank the target's new role
    if (ROLE_HIERARCHY[actorRole] <= ROLE_HIERARCHY[newRole] && actorRole !== 'owner') {
      throw new ForbiddenError('Cannot assign a role equal to or above your own');
    }

    const updated = await workspaceRepository.updateMemberRole(memberId, workspaceId, newRole);
    if (!updated) throw new NotFoundError('Member');

    return { id: memberId, role: newRole };
  },

  async removeMember(workspaceId, memberId, actorUserId) {
    const member = await db.WorkspaceMember.findOne({
      where: { id: memberId, workspace_id: workspaceId },
    });
    if (!member) throw new NotFoundError('Member');

    // Cannot remove the owner
    if (member.role === 'owner') {
      throw new ForbiddenError('Cannot remove the workspace owner');
    }

    // Cannot remove yourself (use leave instead, if we add it)
    if (member.user_id === actorUserId) {
      throw new ValidationError('Cannot remove yourself');
    }

    await workspaceRepository.removeMember(memberId, workspaceId);

    // If removed user had this as current_workspace, clear it
    await db.User.update(
      { current_workspace_id: null },
      { where: { id: member.user_id, current_workspace_id: workspaceId } },
    );

    return { removed: true };
  },

  // ─── Invitations ───

  async invite(workspaceId, email, role, invitedByUserId) {
    // Check if already a member
    const existingUser = await db.User.findOne({ where: { email } });
    if (existingUser) {
      const existingMembership = await workspaceRepository.findMembership(workspaceId, existingUser.id);
      if (existingMembership) {
        throw new ConflictError('This user is already a member of this workspace');
      }
    }

    // Check for pending invite
    const pendingInvite = await workspaceRepository.findPendingInvite(workspaceId, email);
    if (pendingInvite) {
      throw new ConflictError('An invitation has already been sent to this email');
    }

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + INVITE_EXPIRY_DAYS);

    const invite = await workspaceRepository.createInvite({
      id: generateId(),
      workspace_id: workspaceId,
      email,
      role,
      invited_by: invitedByUserId,
      token,
      status: 'pending',
      expires_at: expiresAt,
    });

    // Send invite email
    const workspace = await workspaceRepository.findById(workspaceId);
    const inviter = await db.User.findByPk(invitedByUserId, { attributes: ['name'] });
    const acceptUrl = `${config.corsAllowlist[0]}/invite/accept?token=${token}`;

    const inviteContent = buildWorkspaceInviteEmail({
      inviterName: inviter?.name || 'A team member',
      workspaceName: workspace.name,
      role,
      acceptUrl,
    });
    // The accept URL IS the invite token — never wrap it in a tracking redirector.
    await sendEmail({ to: email, ...inviteContent, trackClicks: false });

    return { id: invite.id, email, role, status: 'pending', expires_at: expiresAt };
  },

  async acceptInvite(token, userId) {
    const invite = await workspaceRepository.findInviteByToken(token);
    if (!invite) throw new ValidationError('Invitation is invalid or has expired');
    if (invite.expires_at < new Date()) throw new ValidationError('Invitation has expired');

    // Verify the accepting user's email matches the invite
    const user = await db.User.findByPk(userId, { attributes: ['email'] });
    if (user.email !== invite.email) {
      throw new ForbiddenError('This invitation was sent to a different email address');
    }

    // Check not already a member
    const existing = await workspaceRepository.findMembership(invite.workspace_id, userId);
    if (existing) throw new ConflictError('Already a member of this workspace');

    const result = await db.sequelize.transaction(async (transaction) => {
      await workspaceRepository.addMember({
        id: generateId(),
        workspaceId: invite.workspace_id,
        userId,
        role: invite.role,
        transaction,
      });

      await workspaceRepository.markInviteAccepted(invite.id, transaction);

      return {
        workspace: invite.Workspace
          ? { id: invite.Workspace.id, name: invite.Workspace.name, slug: invite.Workspace.slug }
          : null,
        role: invite.role,
      };
    });

    return result;
  },

  async listInvites(workspaceId) {
    const invites = await workspaceRepository.listInvites(workspaceId);
    return invites.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      status: i.status,
      expires_at: i.expires_at,
      invited_by: i.inviter ? { id: i.inviter.id, name: i.inviter.name } : null,
      created_at: i.created_at ?? i.createdAt,
    }));
  },
};
