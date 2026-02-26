'use strict';

const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  UnauthorizedError,
  NotFoundError,
  ValidationError,
  hashToken,
} = require('../../../../shared');
const db = require('../models');
const { getRedisClient } = require('../config/redis');
const auditLogService = require('./auditLog.service');

const logger = createLogger('admin-service:auth');

const { Admin, AdminRefreshToken } = db;

/**
 * Generate access + refresh token pair for an admin.
 */
function generateTokens(admin) {
  const accessPayload = {
    id: admin.id,
    email: admin.email,
    role: admin.role,
    permissions: admin.permissions,
    type: 'admin_access',
  };

  const accessToken = jwt.sign(accessPayload, process.env.ADMIN_JWT_SECRET, {
    expiresIn: process.env.ADMIN_JWT_EXPIRES_IN || '4h',
  });

  const refreshPayload = {
    id: admin.id,
    type: 'admin_refresh',
    jti: uuidv4(),
  };

  const refreshToken = jwt.sign(refreshPayload, process.env.ADMIN_REFRESH_SECRET, {
    expiresIn: process.env.ADMIN_REFRESH_EXPIRES_IN || '7d',
  });

  return { accessToken, refreshToken };
}

/**
 * Parse expiry duration string (e.g. '7d', '4h') into milliseconds.
 */
function parseDuration(str) {
  const match = str.match(/^(\d+)(s|m|h|d)$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000; // default 7d
  const val = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * multipliers[unit];
}

/**
 * Login admin with email + password.
 */
async function login(email, password, req) {
  const admin = await Admin.findOne({ where: { email, isActive: true } });

  if (!admin) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await admin.validatePassword(password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(admin);

  // Store refresh token hash
  const tokenH = hashToken(refreshToken);
  const expiresMs = parseDuration(process.env.ADMIN_REFRESH_EXPIRES_IN || '7d');

  await AdminRefreshToken.create({
    adminId: admin.id,
    tokenHash: tokenH,
    expiresAt: new Date(Date.now() + expiresMs),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || null,
  });

  // Update login stats
  await admin.update({
    lastLoginAt: new Date(),
    loginCount: admin.loginCount + 1,
  });

  // Audit log
  await auditLogService.create(admin.id, 'admin.login', 'admin', admin.id, null, req);

  logger.info('Admin logged in', { adminId: admin.id, email: admin.email });

  return {
    accessToken,
    refreshToken,
    admin: admin.toJSON(),
  };
}

/**
 * Refresh access token using refresh token.
 */
async function refreshTokenFn(token, req) {
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.ADMIN_REFRESH_SECRET);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  if (decoded.type !== 'admin_refresh') {
    throw new UnauthorizedError('Invalid token type');
  }

  const tokenH = hashToken(token);
  const storedToken = await AdminRefreshToken.findOne({
    where: { tokenHash: tokenH, isRevoked: false },
  });

  if (!storedToken) {
    throw new UnauthorizedError('Refresh token not found or already revoked');
  }

  if (new Date(storedToken.expiresAt) < new Date()) {
    await storedToken.update({ isRevoked: true });
    throw new UnauthorizedError('Refresh token expired');
  }

  // Revoke old token (rotation)
  await storedToken.update({ isRevoked: true });

  // Get admin
  const admin = await Admin.findByPk(decoded.id);
  if (!admin || !admin.isActive) {
    throw new UnauthorizedError('Admin account not found or inactive');
  }

  // Generate new token pair
  const { accessToken, refreshToken: newRefreshToken } = generateTokens(admin);

  // Store new refresh token
  const newTokenH = hashToken(newRefreshToken);
  const expiresMs = parseDuration(process.env.ADMIN_REFRESH_EXPIRES_IN || '7d');

  await AdminRefreshToken.create({
    adminId: admin.id,
    tokenHash: newTokenH,
    expiresAt: new Date(Date.now() + expiresMs),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || null,
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
    admin: admin.toJSON(),
  };
}

/**
 * Logout: revoke refresh token and blacklist access token.
 */
async function logout(accessToken, refreshToken) {
  // Blacklist access token in Redis (TTL = ADMIN_JWT_EXPIRES_IN)
  if (accessToken) {
    const redis = getRedisClient();
    const expiresMs = parseDuration(process.env.ADMIN_JWT_EXPIRES_IN || '4h');
    const ttlSeconds = Math.ceil(expiresMs / 1000);
    await redis.set(`blacklist:${accessToken}`, '1', 'EX', ttlSeconds);
  }

  // Revoke refresh token
  if (refreshToken) {
    const tokenH = hashToken(refreshToken);
    await AdminRefreshToken.update(
      { isRevoked: true },
      { where: { tokenHash: tokenH } },
    );
  }

  logger.info('Admin logged out');
}

/**
 * Get admin profile by ID.
 */
async function getProfile(adminId) {
  const admin = await Admin.findByPk(adminId, {
    attributes: { exclude: ['password'] },
  });

  if (!admin) {
    throw new NotFoundError('Admin not found');
  }

  return admin.toJSON();
}

/**
 * Update admin profile.
 */
async function updateProfile(adminId, data) {
  const admin = await Admin.findByPk(adminId);

  if (!admin) {
    throw new NotFoundError('Admin not found');
  }

  // Password change requires current password
  if (data.newPassword) {
    if (!data.currentPassword) {
      throw new ValidationError('Current password is required to set a new password');
    }
    const valid = await admin.validatePassword(data.currentPassword);
    if (!valid) {
      throw new ValidationError('Current password is incorrect');
    }
    admin.password = data.newPassword; // hook will hash it
  }

  if (data.firstName) admin.firstName = data.firstName;
  if (data.lastName) admin.lastName = data.lastName;
  if (data.avatarUrl !== undefined) admin.avatarUrl = data.avatarUrl;

  await admin.save();

  logger.info('Admin profile updated', { adminId });

  return admin.toJSON();
}

module.exports = {
  login,
  refreshToken: refreshTokenFn,
  logout,
  getProfile,
  updateProfile,
};
