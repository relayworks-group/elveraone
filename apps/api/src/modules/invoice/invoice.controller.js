import { invoiceService } from './invoice.service.js';

export const invoiceController = {
  async list(req, res) {
    const result = await invoiceService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await invoiceService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await invoiceService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await invoiceService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await invoiceService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async approve(req, res) {
    const data = await invoiceService.approve(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async send(req, res) {
    const data = await invoiceService.sendInvoice(req.workspaceId, req.params.id, req.body || {}, {
      userId: req.userId,
    });
    res.json({ data });
  },

  async markPaid(req, res) {
    const data = await invoiceService.markPaid(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },

  async pdf(req, res) {
    const { buffer, filename, engine } = await invoiceService.renderPdf(req.workspaceId, req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('X-Invoice-Pdf-Engine', engine);
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    const disposition = req.query.download ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename.replace(/"/g, '')}"`);
    res.send(buffer);
  },
};
