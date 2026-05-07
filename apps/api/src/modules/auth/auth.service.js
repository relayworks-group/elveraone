import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from '../../lib/config.js';
import { generateId } from '../../lib/ids.js';
import { ConflictError, UnauthorizedError, LockedError, ValidationError } from '../../lib/errors.js';
import { sessionManager } from '../../lib/session.js';
import { authRepository } from './auth.repository.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildVerificationEmail } from '../../emails/verification.js';

const VERIFICATION_TOKEN_EXPIRY = '24h';

export const authService = {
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

    return { id: user.id, email: user.email, name: user.name };
  },

  /**
   * Login: verify credentials, check account status,
   * issue access token + refresh token, create Redis session.
   *
   * @param {{ email: string, password: string }} data
   * @returns {Promise<{ user: object, accessToken: string, refreshToken: string, sessionId: string }>}
   */
  async login({ email, password }) {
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

    // Create session (access token + refresh token in Redis)
    const { accessToken, refreshToken, sessionId } = await sessionManager.create({
      id: user.id,
      email: user.email,
      name: user.name,
    });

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
    };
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
    const token = jwt.sign(
      { sub: user.id, purpose: 'email_verification' },
      config.jwt.accessSecret,
      { expiresIn: VERIFICATION_TOKEN_EXPIRY }
    );

    const verificationUrl = `${config.corsAllowlist[0]}/verify?token=${token}`;
    const emailContent = buildVerificationEmail({ name: user.name, verificationUrl });

    await sendEmail({
      to: user.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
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
      throw new ValidationError('Verification link is invalid or has already been used');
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
};
