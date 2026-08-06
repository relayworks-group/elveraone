import { bankingService } from './banking.service.js';

export const bankingController = {
  async overview(req, res) {
    const data = await bankingService.overview(req.workspaceId);
    res.json({ data });
  },

  async listConnections(req, res) {
    const data = await bankingService.listConnections(req.workspaceId);
    res.json({ data });
  },

  async basiqConnectInit(req, res) {
    const data = await bankingService.basiqConnectInit(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async basiqConnectFinalise(req, res) {
    const data = await bankingService.basiqConnectFinalise(req.workspaceId, req.body);
    res.json({ data });
  },

  async plaidConnectInit(req, res) {
    const data = await bankingService.plaidConnectInit(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async plaidConnectFinalise(req, res) {
    const data = await bankingService.plaidConnectFinalise(req.workspaceId, req.body);
    res.json({ data });
  },

  // 202: the sync itself runs on the worker, not in this request.
  async sync(req, res) {
    const data = await bankingService.requestSync(req.workspaceId, req.body);
    res.status(202).json({ data });
  },

  async disconnect(req, res) {
    const data = await bankingService.disconnect(req.workspaceId, req.params.id);
    res.json({ data });
  },
};
