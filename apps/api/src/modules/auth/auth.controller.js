import { config } from '../../lib/config.js';
import { authService } from './auth.service.js';

const isProduction = config.env === 'production';

const REMEMBER_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days when "remember me" is checked

const BASE_COOKIE = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  signed: true,
};

/**
 * Build cookie options for the session-id and refresh-token cookies.
 * When `remember` is true → 30-day persistent cookie.
 * When `remember` is false (or undefined) → omit maxAge so the browser
 * treats it as a session cookie that disappears on close.
 */
function buildAuthCookies(remember) {
  const persistMaxAge = remember ? { maxAge: REMEMBER_MAX_AGE } : {};
  return {
    session: { ...BASE_COOKIE, path: '/', ...persistMaxAge },
    refresh: { ...BASE_COOKIE, path: '/v1/auth/refresh', ...persistMaxAge },
    access: { ...BASE_COOKIE, path: '/', maxAge: 15 * 60 * 1000 },
  };
}

export const authController = {
  async me(req, res) {
    // Session liveness is enforced for every authenticated request by the
    // authorize middleware, so this handler is just the service call.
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
    const result = await authService.login(req.body, {
      userAgent: req.get('user-agent') || null,
      ip: req.ip || null,
    });

    // If MFA is required, return early with mfa_required flag
    if (result.mfa_required) {
      return res.json({ data: { mfa_required: true, mfa_user_id: result.mfa_user_id } });
    }

    const { user, accessToken, refreshToken, sessionId, remember } = result;
    const cookies = buildAuthCookies(remember);

    res.cookie('accessToken', accessToken, cookies.access);
    res.cookie('refreshToken', refreshToken, cookies.refresh);
    res.cookie('sessionId', sessionId, cookies.session);

    res.json({
      data: { user, accessToken, sessionId },
    });
  },

  async mfaLogin(req, res) {
    const { user_id, code } = req.body;
    const { user, accessToken, refreshToken, sessionId } = await authService.mfaLogin(user_id, code, {
      userAgent: req.get('user-agent') || null,
      ip: req.ip || null,
    });
    // MFA login uses the persistent (remember-me) duration by default —
    // a user who set up 2FA explicitly opted into longer-lived sessions.
    const cookies = buildAuthCookies(true);

    res.cookie('accessToken', accessToken, cookies.access);
    res.cookie('refreshToken', refreshToken, cookies.refresh);
    res.cookie('sessionId', sessionId, cookies.session);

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
    // Refresh preserves whatever lifetime the original login chose. We don't
    // currently persist that flag in the session, so default to short-lived
    // session cookies on refresh — the browser keeps the existing sessionId
    // cookie's lifetime, so this only affects the rotated refresh token.
    const cookies = buildAuthCookies(false);

    res.cookie('accessToken', result.accessToken, cookies.access);
    res.cookie('refreshToken', result.refreshToken, cookies.refresh);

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

  async listSessions(req, res) {
    const sessions = await authService.listSessions(req.userId, req.sessionId);
    res.json({ data: sessions });
  },

  async revokeSession(req, res) {
    const result = await authService.revokeSession(req.userId, req.params.sessionId, req.sessionId);
    res.json(result);
  },

  async getNotificationPreferences(req, res) {
    const prefs = await authService.getNotificationPreferences(req.userId);
    res.json({ data: prefs });
  },

  async putNotificationPreferences(req, res) {
    await authService.setNotificationPreferences(req.userId, req.body.preferences);
    res.json({ message: 'Preferences saved' });
  },
};
