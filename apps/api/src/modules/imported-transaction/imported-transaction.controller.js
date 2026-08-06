import { importedTransactionService } from './imported-transaction.service.js';

export const importedTransactionController = {
  async list(req, res) {
    const result = await importedTransactionService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await importedTransactionService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async ignore(req, res) {
    const data = await importedTransactionService.ignore(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async unignore(req, res) {
    const data = await importedTransactionService.unignore(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async bulkIgnore(req, res) {
    const data = await importedTransactionService.bulkIgnore(
      req.workspaceId,
      req.body.imported_transaction_ids,
    );
    res.json({ data });
  },
};
