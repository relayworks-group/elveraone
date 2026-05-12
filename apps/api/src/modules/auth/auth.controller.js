import { config } from '../../lib/config.js';
import { authService } from './auth.service.js';

const isProduction = config.env === 'production';

/** Cookie options for the session id (HTTP-only, not accessible to JS). */
const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  signed: true,
};

/** Cookie options for the refresh token (HTTP-only, scoped to refresh path). */
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/v1/auth/refresh',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  signed: true,
};

/** Cookie options for the access token (HTTP-only). */
const ACCESS_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
  maxAge: 15 * 60 * 1000, // 15 minutes
  signed: true,
};

export const authController = {
  async me(req, res) {
    const result = await authService.me(req.userId);
    res.json({ data: result });
  },

  async register(req, res) {
    const user = await authService.register(req.body);
    res.status(201).json({
      data: user,
      message: 'Registration successful. Please check your email to verify your account.',
    });
  },

  async login(req, res) {
    const result = await authService.login(req.body);

    // If MFA is required, return early with mfa_required flag
    if (result.mfa_required) {
      return res.json({ data: { mfa_required: true, mfa_user_id: result.mfa_user_id } });
    }

    const { user, accessToken, refreshToken, sessionId } = result;

    // Set HTTP-only cookies
    res.cookie('accessToken', accessToken, ACCESS_COOKIE_OPTIONS);
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
    res.cookie('sessionId', sessionId, SESSION_COOKIE_OPTIONS);

    res.json({
      data: { user, accessToken, sessionId },
    });
  },

  async mfaLogin(req, res) {
    const { user_id, code } = req.body;
    const { user, accessToken, refreshToken, sessionId } = await authService.mfaLogin(user_id, code);

    res.cookie('accessToken', accessToken, ACCESS_COOKIE_OPTIONS);
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
    res.cookie('sessionId', sessionId, SESSION_COOKIE_OPTIONS);

    res.json({ data: { user, accessToken, sessionId } });
  },

  async mfaSetup(req, res) {
    const result = await authService.mfaSetup(req.userId);
    res.json({ data: result });
  },

  async mfaVerify(req, res) {
    const result = await authService.mfaVerify(req.userId, req.body.code);
    res.json({ data: result });
  },

  async mfaDisable(req, res) {
    const result = await authService.mfaDisable(req.userId, req.body.password);
    res.json({ data: result });
  },

  async refresh(req, res) {
    const sessionId = req.signedCookies?.sessionId;
    const refreshToken = req.signedCookies?.refreshToken;

    if (!sessionId || !refreshToken) {
      return res.status(401).json({ error: { code: 'unauthorized', message: 'No session' } });
    }

    const result = await authService.refresh(sessionId, refreshToken);

    // Set rotated cookies
    res.cookie('accessToken', result.accessToken, ACCESS_COOKIE_OPTIONS);
    res.cookie('refreshToken', result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.json({
      data: { accessToken: result.accessToken },
    });
  },

  async logout(req, res) {
    const sessionId = req.signedCookies?.sessionId;
    if (sessionId) {
      await authService.logout(sessionId);
    }

    // Clear all auth cookies
    res.clearCookie('accessToken', { path: '/' });
    res.clearCookie('refreshToken', { path: '/v1/auth/refresh' });
    res.clearCookie('sessionId', { path: '/' });

    res.json({ message: 'Logged out' });
  },

  async verifyEmail(req, res) {
    const result = await authService.verifyEmail(req.query.token);
    res.json({ data: result });
  },

  async resendVerification(req, res) {
    await authService.resendVerification(req.body.email);
    res.json({ message: 'If an unverified account exists, a verification email has been sent.' });
  },

  async forgotPassword(req, res) {
    await authService.forgotPassword(req.body.email);
    // Always return success — don't reveal whether account exists
    res.json({ message: 'If an account exists, a password reset email has been sent.' });
  },

  async resetPassword(req, res) {
    const result = await authService.resetPassword(req.body.token, req.body.password);
    res.json({ data: result });
  },

  async updateMe(req, res) {
    const result = await authService.updateProfile(req.userId, req.body);
    res.json({ data: result });
  },

  async changePassword(req, res) {
    await authService.changePassword(req.userId, req.body.current_password, req.body.new_password);
    res.json({ message: 'Password updated' });
  },
};
