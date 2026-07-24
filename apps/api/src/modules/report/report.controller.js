import { reportService } from './report.service.js';

export const reportController = {
  async trialBalance(req, res) {
    const result = await reportService.trialBalance(req.workspaceId, req.query);
    res.json(result);
  },

  async balanceSheet(req, res) {
    const result = await reportService.balanceSheet(req.workspaceId, req.query);
    res.json(result);
  },

  async profitAndLoss(req, res) {
    const result = await reportService.profitAndLoss(req.workspaceId, req.query);
    res.json(result);
  },

  async cashFlow(req, res) {
    const result = await reportService.cashFlow(req.workspaceId, req.query);
    res.json(result);
  },

  async bas(req, res) {
    const result = await reportService.bas(req.workspaceId, req.query);
    res.json(result);
  },
};
