import { uploadService } from './upload.service.js';

export const uploadController = {
  async presign(req, res) {
    const result = await uploadService.presign(req.body, {
      userId: req.userId,
      workspaceId: req.workspaceId,
      role: req.role,
    });
    res.json({ data: result });
  },
};
