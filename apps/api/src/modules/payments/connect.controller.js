import { connectService } from './connect.service.js';

export const connectController = {
  // GET /v1/payments/connect/status
  async status(req, res) {
    const data = await connectService.getStatus(req.workspaceId);
    res.json({ data });
  },

  // POST /v1/payments/connect/onboard → { url } (Stripe-hosted onboarding)
  async onboard(req, res) {
    const data = await connectService.createOnboardingLink(req.workspaceId, {
      email: req.body?.email,
    });
    res.json({ data });
  },
};
