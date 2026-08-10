import { smsService } from './sms.service.js';

export const smsController = {
  async send(req, res) {
    const data = await smsService.sendOne(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },
};
