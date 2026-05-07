import { authService } from './auth.service.js';

export const authController = {
  async register(req, res) {
    const user = await authService.register(req.body);
    res.status(201).json({
      data: user,
      message: 'Registration successful. Please check your email to verify your account.',
    });
  },

  async verifyEmail(req, res) {
    const result = await authService.verifyEmail(req.query.token);
    res.json({ data: result });
  },

  async resendVerification(req, res) {
    await authService.resendVerification(req.body.email);
    // Always return success — don't leak whether account exists
    res.json({ message: 'If an unverified account exists, a verification email has been sent.' });
  },
};
