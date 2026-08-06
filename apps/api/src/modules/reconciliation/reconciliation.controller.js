import { reconciliationService } from './reconciliation.service.js';
import { reconciliationRuleService } from './reconciliation-rule.service.js';

export const reconciliationController = {
  async match(req, res) {
    const data = await reconciliationService.match({
      workspaceId: req.workspaceId,
      userId: req.userId,
      ...req.body,
    });
    res.json({ data });
  },

  async unmatch(req, res) {
    const data = await reconciliationService.unmatch({
      workspaceId: req.workspaceId,
      ...req.body,
    });
    res.json({ data });
  },
};

export const reconciliationRuleController = {
  async list(req, res) {
    const result = await reconciliationRuleService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await reconciliationRuleService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await reconciliationRuleService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await reconciliationRuleService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await reconciliationRuleService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },

  // Back-apply every active rule to the existing unmatched feed, so a new rule
  // doesn't only take effect from the next sync onwards.
  async apply(req, res) {
    const data = await reconciliationService.applyRulesTo(req.workspaceId);
    res.json({ data });
  },
};
