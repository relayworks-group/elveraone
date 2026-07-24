import { workspaceService } from './workspace.service.js';

export const workspaceController = {
  async create(req, res) {
    const workspace = await workspaceService.create(req.userId, req.body);
    res.status(201).json({ data: workspace });
  },

  async switchWorkspace(req, res) {
    const result = await workspaceService.switchWorkspace(req.userId, req.params.id);
    res.json({ data: result });
  },

  async list(req, res) {
    const workspaces = await workspaceService.listForUser(req.userId);
    res.json({ data: workspaces });
  },

  async updateCurrent(req, res) {
    const workspace = await workspaceService.updateWorkspace(req.workspaceId, req.body);
    res.json({ data: workspace });
  },

  // ─── Business Settings ───

  async getBusinessSettings(req, res) {
    const settings = await workspaceService.getBusinessSettings(req.workspaceId);
    res.json({ data: settings });
  },

  async updateBusinessSettings(req, res) {
    const settings = await workspaceService.updateBusinessSettings(req.workspaceId, req.body);
    res.json({ data: settings });
  },

  // ─── Members ───

  async listMembers(req, res) {
    const members = await workspaceService.listMembers(req.workspaceId);
    res.json({ data: members });
  },

  async changeRole(req, res) {
    const result = await workspaceService.changeRole(
      req.workspaceId,
      req.params.memberId,
      req.body.role,
      req.role,
    );
    res.json({ data: result });
  },

  async removeMember(req, res) {
    const result = await workspaceService.removeMember(req.workspaceId, req.params.memberId, req.userId);
    res.json({ data: result });
  },

  // ─── Invitations ───

  async invite(req, res) {
    const result = await workspaceService.invite(req.workspaceId, req.body.email, req.body.role, req.userId);
    res.status(201).json({ data: result });
  },

  async acceptInvite(req, res) {
    const result = await workspaceService.acceptInvite(req.body.token, req.userId);
    res.json({ data: result });
  },

  async listInvites(req, res) {
    const invites = await workspaceService.listInvites(req.workspaceId);
    res.json({ data: invites });
  },
};
