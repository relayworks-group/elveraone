import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from '../../lib/config.js';
import { generateId } from '../../lib/ids.js';
import { ConflictError, ValidationError } from '../../lib/errors.js';
import { authRepository } from './auth.repository.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildVerificationEmail } from '../../emails/verification.js';

const VERIFICATION_TOKEN_EXPIRY = '24h';

export const authService = {
  /**
   * Register a new user. Hashes password, creates user row,
   * sends verification email with a signed JWT link.
   *
   * @param {{ email: string, password: string, name: string }} data
   * @returns {Promise<{ id: string, email: string, name: string }>}
   */
  async register({ email, password, name }) {
    // Check for existing user
    const existing = await authRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    // Hash password with argon2id
    const password_hash = await argon2.hash(password, { type: argon2.argon2id });

    // Create user
    const id = generateId();
    const user = await authRepository.create({ id, email, password_hash, name });

    // Send verification email
    await this.sendVerificationEmail(user);

    return { id: user.id, email: user.email, name: user.name };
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
   *
   * @param {string} token
   * @returns {Promise<{ message: string }>}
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
      // Already verified or user not found — don't leak which one
      throw new ValidationError('Verification link is invalid or has already been used');
    }

    return { message: 'Email verified successfully' };
  },

  /**
   * Resend verification email for an unverified user.
   *
   * @param {string} email
   */
  async resendVerification(email) {
    const user = await authRepository.findByEmail(email);

    // Silent success even if user not found — don't leak account existence
    if (!user || user.email_verified_at) return;

    await this.sendVerificationEmail(user);
  },
};
