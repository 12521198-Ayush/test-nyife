'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
  ValidationError,
  createLogger,
  hashToken,
} = require('../../../../shared');
const { kafka: topics } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');
const { publishEvent } = require('../kafka/producers');

const logger = createLogger('auth-service:auth-service');

const BCRYPT_ROUNDS = 12;

class AuthService {
  constructor(models) {
    this.User = models.User;
    this.RefreshToken = models.RefreshToken;
    this.PasswordReset = models.PasswordReset;
  }

  // ─── REGISTER ───────────────────────────────────────────────────────────────
  async register({ email, password, firstName, lastName, phone }) {
    const existing = await this.User.findOne({ where: { email } });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await this.User.create({
      email,
      passwordHash,
      firstName,
      lastName: lastName || null,
      phone: phone || null,
      status: 'pending_verification',
      isEmailVerified: false,
    });

    // Generate email verification token (JWT, 24h)
    const verificationToken = jwt.sign(
      { userId: user.id, email: user.email, purpose: 'email_verification' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EMAIL_VERIFICATION_EXPIRY || '24h' },
    );

    // Publish user.registered event
    await publishEvent(topics.USER_REGISTERED, user.id, {
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      verificationToken,
    });

    logger.info('User registered', { userId: user.id, email: user.email });

    return { user: user.toSafeJSON(), verificationToken };
  }

  // ─── LOGIN ──────────────────────────────────────────────────────────────────
  async login({ email, password, deviceFingerprint, ip }) {
    const user = await this.User.findOne({ where: { email } });
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.status !== 'active') {
      if (user.status === 'pending_verification') {
        throw new UnauthorizedError('Please verify your email before logging in');
      }
      throw new UnauthorizedError('Your account is not active');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate access token (15 min)
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, isSuperAdmin: user.isSuperAdmin },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' },
    );

    // Generate refresh token (7d)
    const rawRefreshToken = crypto.randomBytes(40).toString('hex');
    const hashedRefreshToken = hashToken(rawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.RefreshToken.create({
      userId: user.id,
      token: hashedRefreshToken,
      deviceFingerprint: deviceFingerprint || null,
      expiresAt,
    });

    // Update last login
    await user.update({ lastLoginAt: new Date(), lastLoginIp: ip || null });

    logger.info('User logged in', { userId: user.id });

    return {
      user: user.toSafeJSON(),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  // ─── REFRESH TOKEN ──────────────────────────────────────────────────────────
  async refreshToken(rawRefreshToken) {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh token is required');
    }

    const hashedToken = hashToken(rawRefreshToken);

    const storedToken = await this.RefreshToken.findOne({
      where: { token: hashedToken, isRevoked: false },
      include: [{ model: this.User, as: 'user' }],
    });

    if (!storedToken) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    if (new Date() > storedToken.expiresAt) {
      await storedToken.update({ isRevoked: true });
      throw new UnauthorizedError('Refresh token has expired');
    }

    const user = storedToken.user;
    if (!user || user.status !== 'active') {
      throw new UnauthorizedError('User account is not active');
    }

    // Revoke old refresh token
    await storedToken.update({ isRevoked: true });

    // Issue new access token
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, isSuperAdmin: user.isSuperAdmin },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' },
    );

    // Issue new refresh token
    const newRawRefreshToken = crypto.randomBytes(40).toString('hex');
    const newHashedRefreshToken = hashToken(newRawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.RefreshToken.create({
      userId: user.id,
      token: newHashedRefreshToken,
      deviceFingerprint: storedToken.deviceFingerprint,
      expiresAt,
    });

    logger.info('Token refreshed', { userId: user.id });

    return {
      accessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  // ─── LOGOUT ─────────────────────────────────────────────────────────────────
  async logout(accessToken, rawRefreshToken) {
    const redis = getRedisClient();

    // Blacklist access token in Redis with TTL = remaining expiry
    if (accessToken) {
      try {
        const decoded = jwt.decode(accessToken);
        if (decoded && decoded.exp) {
          const ttl = decoded.exp - Math.floor(Date.now() / 1000);
          if (ttl > 0) {
            await redis.setex(`bl:${accessToken}`, ttl, '1');
          }
        }
      } catch (err) {
        logger.warn('Failed to blacklist access token', { error: err.message });
      }
    }

    // Revoke refresh token
    if (rawRefreshToken) {
      const hashedToken = hashToken(rawRefreshToken);
      await this.RefreshToken.update(
        { isRevoked: true },
        { where: { token: hashedToken } },
      );
    }

    logger.info('User logged out');
  }

  // ─── VERIFY EMAIL ──────────────────────────────────────────────────────────
  async verifyEmail(token) {
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new UnauthorizedError('Verification link has expired');
      }
      throw new UnauthorizedError('Invalid verification token');
    }

    if (decoded.purpose !== 'email_verification') {
      throw new UnauthorizedError('Invalid verification token');
    }

    const user = await this.User.findByPk(decoded.userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (user.isEmailVerified) {
      throw new ValidationError('Email is already verified');
    }

    await user.update({ isEmailVerified: true, status: 'active' });

    logger.info('Email verified', { userId: user.id });

    return user.toSafeJSON();
  }

  // ─── FORGOT PASSWORD ───────────────────────────────────────────────────────
  async forgotPassword(email) {
    const user = await this.User.findOne({ where: { email } });
    if (!user) {
      // Return silently to prevent email enumeration
      logger.warn('Forgot password requested for non-existent email', { email });
      return;
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    // Expire in 10 minutes
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    // Invalidate previous OTPs for this user
    await this.PasswordReset.update(
      { isUsed: true },
      { where: { userId: user.id, isUsed: false } },
    );

    await this.PasswordReset.create({
      userId: user.id,
      otp,
      expiresAt,
    });

    // Publish event so notification service can send the OTP
    await publishEvent('notification.dispatch', user.id, {
      type: 'password_reset_otp',
      userId: user.id,
      email: user.email,
      otp,
    });

    logger.info('Password reset OTP generated', { userId: user.id });
  }

  // ─── RESET PASSWORD ────────────────────────────────────────────────────────
  async resetPassword({ email, otp, newPassword }) {
    const user = await this.User.findOne({ where: { email } });
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const resetRecord = await this.PasswordReset.findOne({
      where: { userId: user.id, otp, isUsed: false },
      order: [['createdAt', 'DESC']],
    });

    if (!resetRecord) {
      throw new ValidationError('Invalid OTP');
    }

    if (new Date() > resetRecord.expiresAt) {
      await resetRecord.update({ isUsed: true });
      throw new ValidationError('OTP has expired');
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    // Update user
    await user.update({ passwordHash });

    // Mark OTP as used
    await resetRecord.update({ isUsed: true });

    // Invalidate all refresh tokens for security
    await this.RefreshToken.update(
      { isRevoked: true },
      { where: { userId: user.id, isRevoked: false } },
    );

    logger.info('Password reset successful', { userId: user.id });
  }

  // ─── CHANGE PASSWORD ───────────────────────────────────────────────────────
  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await this.User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await user.update({ passwordHash });

    // Invalidate all refresh tokens
    await this.RefreshToken.update(
      { isRevoked: true },
      { where: { userId: user.id, isRevoked: false } },
    );

    logger.info('Password changed', { userId: user.id });
  }

  // ─── GET ME ─────────────────────────────────────────────────────────────────
  async getMe(userId) {
    const user = await this.User.findByPk(userId, {
      attributes: { exclude: ['passwordHash', 'password_hash', 'deletedAt', 'deleted_at'] },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user.toSafeJSON();
  }
}

module.exports = AuthService;
