import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from '../../lib/config.js';
import { generateId } from '../../lib/ids.js';
import { redis } from '../../lib/redis.js';
import { ConflictError, UnauthorizedError, LockedError, ValidationError } from '../../lib/errors.js';
import { sessionManager } from '../../lib/session.js';
import { authRepository } from './auth.repository.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildVerificationEmail } from '../../emails/verification.js';
import { buildPasswordResetEmail } from '../../emails/password-reset.js';
import { buildWelcomeEmail } from '../../emails/welcome.js';
import { generateMfaSecret, verifyTotpCode, generateRecoveryCodes, useRecoveryCode } from '../../lib/mfa.js';

const VERIFICATION_TOKEN_EXPIRY = '24h';
const RESET_TOKEN_EXPIRY = '1h';
const RESET_TOKEN_TTL = 3600; // 1h in seconds — for Redis used-token tracking
const USED_RESET_PREFIX = 'used_reset:';

export const authService = {
  /**
   * Get current user profile with workspace memberships.
   * Returns user data, list of workspaces with roles, and current workspace context.
   */
  async me(userId) {
    const user = await authRepository.findByIdWithMemberships(userId);
    if (!user) throw new UnauthorizedError('User not found');

    const memberships = (user.memberships || []).map((m) => ({
      id: m.id,
      workspace_id: m.workspace_id,
      role: m.role,
      joined_at: m.created_at ?? m.createdAt,
      workspace: m.Workspace
        ? {
            id: m.Workspace.id,
            name: m.Workspace.name,
            slug: m.Workspace.slug,
            plan: m.Workspace.plan,
            subscription_status: m.Workspace.subscription_status,
            trial_ends_at: m.Workspace.trial_ends_at,
            logo_url: m.Workspace.logo_url,
          }
        : null,
    }));

    // Determine current workspace and role
    const currentWorkspaceId = user.current_workspace_id;
    const currentMembership = currentWorkspaceId
      ? memberships.find((m) => m.workspace_id === currentWorkspaceId)
      : memberships[0] || null;

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        email_verified_at: user.email_verified_at,
        mfa_enabled: !!user.mfa_enabled,
        current_workspace_id: currentWorkspaceId,
        created_at: user.created_at ?? user.createdAt,
        avatar_url: user.avatar_url,
      },
      memberships,
      current_workspace: currentMembership?.workspace || null,
      current_role: currentMembership?.role || null,
    };
  },

  /**
   * Register a new user. Hashes password, creates user row,
   * sends verification email with a signed JWT link.
   */
  async register({ email, password, name }) {
    const existing = await authRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const password_hash = await argon2.hash(password, { type: argon2.argon2id });
    const id = generateId();
    const user = await authRepository.create({ id, email, password_hash, name });

    await this.sendVerificationEmail(user);

    // Welcome email is fire-and-forget — registration must not block on it,
    // and verification (above) is the critical send.
    const welcomeContent = buildWelcomeEmail({ name: user.name });
    sendEmail({ to: user.email, ...welcomeContent, trackClicks: false }).catch(() => {});

    return { id: user.id, email: user.email, name: user.name };
  },

  /**
   * Login: verify credentials, check account status,
   * issue access token + refresh token, create Redis session.
   *
   * `remember` controls cookie lifetime: true → 30-day persistent cookies,
   * false → session-only cookies that expire when the browser closes.
   *
   * @param {{ email: string, password: string, remember?: boolean }} data
   * @returns {Promise<{ user: object, accessToken: string, refreshToken: string, sessionId: string, remember: boolean }>}
   */
  async login({ email, password, remember = false }, meta = {}) {
    const user = await authRepository.findByEmail(email);

    // Generic message — don't reveal whether account exists
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Check if account is locked
    if (user.locked_at) {
      throw new LockedError('Account is locked. Please contact support.');
    }

    // Verify password
    const valid = await argon2.verify(user.password_hash, password);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Check if MFA is enabled
    if (user.mfa_enabled) {
      return { mfa_required: true, mfa_user_id: user.id };
    }

    // Create session (access token + refresh token in Redis)
    const { accessToken, refreshToken, sessionId } = await sessionManager.create(
      { id: user.id, email: user.email, name: user.name },
      meta,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        email_verified_at: user.email_verified_at,
      },
      accessToken,
      refreshToken,
      sessionId,
      remember,
    };
  },

  /**
   * Complete login with MFA code (TOTP or recovery code).
   */
  async mfaLogin(userId, code, meta = {}) {
    const user = await authRepository.findById(userId);
    if (!user || !user.mfa_enabled || !user.mfa_secret) {
      throw new UnauthorizedError('Invalid MFA request');
    }

    // Try TOTP first
    const totpValid = verifyTotpCode(user.mfa_secret, code);
    if (!totpValid) {
      // Try recovery code
      const codes = JSON.parse(user.mfa_recovery_codes || '[]');
      const remaining = useRecoveryCode(codes, code);
      if (!remaining) {
        throw new UnauthorizedError('Invalid verification code');
      }
      // Update recovery codes (one fewer)
      await authRepository.updateMfaRecoveryCodes(user.id, JSON.stringify(remaining));
    }

    // Create session
    const { accessToken, refreshToken, sessionId } = await sessionManager.create(
      { id: user.id, email: user.email, name: user.name },
      meta,
    );

    return {
      user: { id: user.id, email: user.email, name: user.name, email_verified_at: user.email_verified_at },
      accessToken,
      refreshToken,
      sessionId,
    };
  },

  /**
   * Start MFA setup: generate secret and provisioning URI.
   */
  async mfaSetup(userId) {
    const user = await authRepository.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');
    if (user.mfa_enabled) throw new ConflictError('MFA is already enabled');

    const { secret, uri } = generateMfaSecret(user.email);
    // Store secret temporarily (not yet enabled until verified)
    await authRepository.updateMfaSecret(user.id, secret);

    return { secret, uri };
  },

  /**
   * Verify TOTP code to complete MFA setup. Returns recovery codes.
   */
  async mfaVerify(userId, code) {
    const user = await authRepository.findById(userId);
    if (!user || !user.mfa_secret) throw new ValidationError('MFA setup not started');
    if (user.mfa_enabled) throw new ConflictError('MFA is already enabled');

    const valid = verifyTotpCode(user.mfa_secret, code);
    if (!valid) throw new ValidationError('Invalid verification code');

    // Enable MFA and generate recovery codes
    const recoveryCodes = generateRecoveryCodes();
    await authRepository.enableMfa(user.id, JSON.stringify(recoveryCodes));

    return { recovery_codes: recoveryCodes };
  },

  /**
   * Disable MFA after password confirmation.
   */
  async mfaDisable(userId, password) {
    const user = await authRepository.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');
    if (!user.mfa_enabled) throw new ValidationError('MFA is not enabled');

    // Require password confirmation
    const valid = await argon2.verify(user.password_hash, password);
    if (!valid) throw new UnauthorizedError('Invalid password');

    await authRepository.disableMfa(user.id);
    return { message: 'MFA has been disabled' };
  },

  /**
   * Refresh an expired access token using a valid refresh token.
   */
  async refresh(sessionId, refreshToken) {
    const result = await sessionManager.refresh(sessionId, refreshToken);
    if (!result) {
      throw new UnauthorizedError('Invalid or expired session');
    }
    return result;
  },

  /**
   * Logout: destroy the Redis session.
   */
  async logout(sessionId) {
    await sessionManager.destroy(sessionId);
  },

  /**
   * Generate a signed verification token and send the email.
   */
  async sendVerificationEmail(user) {
    const token = jwt.sign({ sub: user.id, purpose: 'email_verification' }, config.jwt.accessSecret, {
      expiresIn: VERIFICATION_TOKEN_EXPIRY,
    });

    const verificationUrl = `${config.corsAllowlist[0]}/verify?token=${token}`;
    const emailContent = buildVerificationEmail({ name: user.name, verificationUrl });

    await sendEmail({
      to: user.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
      // The verification URL IS the token — never wrap it in a tracking redirector.
      trackClicks: false,
    });
  },

  /**
   * Verify a user's email using the signed token.
   */
  async verifyEmail(token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.accessSecret);
    } catch {
      throw new ValidationError('Verification link is invalid or has expired');
    }

    if (payload.purpose !== 'email_verification') {
      throw new ValidationError('Invalid verification token');
    }

    const updated = await authRepository.markEmailVerified(payload.sub);
    if (!updated) {
      // Could be already verified — check before throwing
      const user = await authRepository.findById(payload.sub);
      if (user?.email_verified_at) {
        return { message: 'Email already verified' };
      }
      throw new ValidationError('Verification link is invalid or has expired');
    }

    return { message: 'Email verified successfully' };
  },

  /**
   * Resend verification email for an unverified user.
   */
  async resendVerification(email) {
    const user = await authRepository.findByEmail(email);
    if (!user || user.email_verified_at) return;
    await this.sendVerificationEmail(user);
  },

  /**
   * Send a password reset email with a signed link (1h validity).
   * Always returns silently — never reveals whether account exists.
   */
  async forgotPassword(email) {
    const user = await authRepository.findByEmail(email);
    if (!user) return; // silent — no account enumeration

    const token = jwt.sign({ sub: user.id, purpose: 'password_reset' }, config.jwt.refreshSecret, {
      expiresIn: RESET_TOKEN_EXPIRY,
    });

    const resetUrl = `${config.corsAllowlist[0]}/reset-password?token=${token}`;
    const emailContent = buildPasswordResetEmail({ name: user.name, resetUrl });

    await sendEmail({
      to: user.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
      // The reset URL IS the token — never wrap it in a tracking redirector.
      trackClicks: false,
    });
  },

  /**
   * Reset password: verify the token, update hash, invalidate all sessions.
   * Used or expired tokens are rejected.
   */
  async resetPassword(token, newPassword) {
    // Check if token has already been used
    const usedKey = `${USED_RESET_PREFIX}${token}`;
    const alreadyUsed = await redis.get(usedKey);
    if (alreadyUsed) {
      throw new ValidationError('This reset link has already been used');
    }

    // Verify JWT
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.refreshSecret);
    } catch {
      throw new ValidationError('Reset link is invalid or has expired');
    }

    if (payload.purpose !== 'password_reset') {
      throw new ValidationError('Invalid reset token');
    }

    // Hash new password
    const password_hash = await argon2.hash(newPassword, { type: argon2.argon2id });

    // Update password
    const updated = await authRepository.updatePasswordHash(payload.sub, password_hash);
    if (!updated) {
      throw new ValidationError('Reset link is invalid or has expired');
    }

    // Mark token as used (TTL matches token expiry so it self-cleans)
    await redis.set(usedKey, '1', 'EX', RESET_TOKEN_TTL);

    // Invalidate all active sessions for this user
    await sessionManager.destroyAllForUser(payload.sub);

    return { message: 'Password has been reset successfully' };
  },

  /**
   * Update the user's profile (currently just name).
   * Returns the refreshed /me payload so the client can hydrate auth state in one call.
   */
  async updateProfile(userId, fields) {
    await authRepository.updateProfile(userId, fields);
    return this.me(userId);
  },

  /**
   * Verify the user's current password and rotate to a new one.
   * Invalidates all other sessions so a compromised credential can't continue to be used.
   */
  async changePassword(userId, currentPassword, newPassword) {
    const user = await authRepository.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');

    const valid = await argon2.verify(user.password_hash, currentPassword);
    if (!valid) throw new ValidationError('Current password is incorrect');

    const password_hash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await authRepository.updatePasswordHash(userId, password_hash);

    // Invalidate all sessions on credential rotation; client will need to log in again
    // on other devices. Keeping the current session active is a usability trade we may
    // revisit by passing the current sessionId through and excluding it here.
    await sessionManager.destroyAllForUser(userId);

    return { message: 'Password updated' };
  },

  /**
   * List the user's active sessions (one entry per browser/device with a
   * valid refresh token). Marks the session id used by the current request
   * so the UI can label it "This device".
   */
  async listSessions(userId, currentSessionId) {
    const sessions = await sessionManager.listForUser(userId);
    return sessions.map((s) => ({ ...s, current: s.id === currentSessionId }));
  },

  /**
   * Revoke a single session. Refuses to revoke the current session through
   * this endpoint — that's what /auth/logout is for and prevents the user
   * from accidentally signing themselves out via the sessions list.
   */
  /** Notification preferences are stored as a free-form JSON map. */
  async getNotificationPreferences(userId) {
    const prefs = await authRepository.getNotificationPreferences(userId);
    return prefs || {};
  },

  async setNotificationPreferences(userId, preferences) {
    await authRepository.setNotificationPreferences(userId, preferences);
    return { message: 'Preferences saved' };
  },

  async revokeSession(userId, sessionId, currentSessionId) {
    if (sessionId === currentSessionId) {
      throw new ValidationError('Use logout to end the current session.');
    }
    await sessionManager.revokeForUser(userId, sessionId);
    return { message: 'Session revoked' };
  },
};
