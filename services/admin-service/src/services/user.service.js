'use strict';

const axios = require('axios');
const jwt = require('jsonwebtoken');
const {
  createLogger,
  NotFoundError,
  AppError,
} = require('../../../../shared');
const auditLogService = require('./auditLog.service');
const settingService = require('./setting.service');

const logger = createLogger('admin-service:user');

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3002';
const ORG_SERVICE_URL = process.env.ORG_SERVICE_URL || 'http://localhost:3003';
const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';

/**
 * Internal service-to-service headers.
 */
function internalHeaders() {
  return {
    'X-Internal-Service': 'admin-service',
    'Content-Type': 'application/json',
  };
}

/**
 * Safe axios GET helper — returns null on 404, re-throws others.
 */
async function safeGet(url, headers) {
  try {
    const res = await axios.get(url, { headers, timeout: 10000 });
    return res.data;
  } catch (err) {
    if (err.response && err.response.status === 404) return null;
    logger.error('Service call failed', { url, error: err.message });
    throw new AppError(`Service call failed: ${err.message}`, err.response?.status || 500);
  }
}

/**
 * List all platform users via auth-service.
 */
async function listUsers({ page = 1, limit = 20, search = '', status = '' }) {
  const params = new URLSearchParams({ page, limit });
  if (search) params.append('search', search);
  if (status) params.append('status', status);

  const url = `${AUTH_SERVICE_URL}/api/v1/auth/internal/users?${params}`;
  const result = await safeGet(url, internalHeaders());

  return result || { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
}

/**
 * Get detailed user info aggregated from multiple services.
 */
async function getUserDetail(userId) {
  const headers = internalHeaders();

  // Parallel calls to aggregate user data
  const [authData, profileData, orgData, subData] = await Promise.all([
    safeGet(`${AUTH_SERVICE_URL}/api/v1/auth/internal/users/${userId}`, headers),
    safeGet(`${USER_SERVICE_URL}/api/v1/users/internal/${userId}`, headers),
    safeGet(`${ORG_SERVICE_URL}/api/v1/organizations/internal/user/${userId}`, headers),
    safeGet(`${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/user/${userId}`, headers),
  ]);

  if (!authData) {
    throw new NotFoundError('User not found');
  }

  return {
    auth: authData.data || authData,
    profile: profileData?.data || profileData || null,
    organizations: orgData?.data || orgData || [],
    subscription: subData?.data || subData || null,
  };
}

/**
 * Suspend a user.
 */
async function suspendUser(userId, adminId, reason) {
  const url = `${AUTH_SERVICE_URL}/api/v1/auth/internal/users/${userId}/status`;
  try {
    const result = await axios.put(url, {
      status: 'suspended',
      reason,
    }, { headers: internalHeaders(), timeout: 10000 });

    // Audit log
    await auditLogService.create(
      adminId,
      'user.suspended',
      'user',
      userId,
      { reason },
    );

    logger.info('User suspended', { userId, adminId, reason });

    return result.data;
  } catch (err) {
    logger.error('Failed to suspend user', { userId, error: err.message });
    throw new AppError(
      err.response?.data?.error?.message || 'Failed to suspend user',
      err.response?.status || 500,
    );
  }
}

/**
 * Activate (reactivate) a user.
 */
async function activateUser(userId, adminId) {
  const url = `${AUTH_SERVICE_URL}/api/v1/auth/internal/users/${userId}/status`;
  try {
    const result = await axios.put(url, {
      status: 'active',
    }, { headers: internalHeaders(), timeout: 10000 });

    await auditLogService.create(
      adminId,
      'user.activated',
      'user',
      userId,
      null,
    );

    logger.info('User activated', { userId, adminId });

    return result.data;
  } catch (err) {
    logger.error('Failed to activate user', { userId, error: err.message });
    throw new AppError(
      err.response?.data?.error?.message || 'Failed to activate user',
      err.response?.status || 500,
    );
  }
}

/**
 * Soft delete a user via auth-service.
 */
async function deleteUser(userId, adminId) {
  const url = `${AUTH_SERVICE_URL}/api/v1/auth/internal/users/${userId}`;
  try {
    const result = await axios.delete(url, { headers: internalHeaders(), timeout: 10000 });

    await auditLogService.create(
      adminId,
      'user.deleted',
      'user',
      userId,
      null,
    );

    logger.info('User deleted', { userId, adminId });

    return result.data;
  } catch (err) {
    logger.error('Failed to delete user', { userId, error: err.message });
    throw new AppError(
      err.response?.data?.error?.message || 'Failed to delete user',
      err.response?.status || 500,
    );
  }
}

/**
 * Impersonate a user: generate a user JWT signed with user JWT_SECRET.
 */
async function impersonateUser(userId, adminId, req) {
  // Get user details from auth-service
  const headers = internalHeaders();
  const authData = await safeGet(
    `${AUTH_SERVICE_URL}/api/v1/auth/internal/users/${userId}`,
    headers,
  );

  if (!authData) {
    throw new NotFoundError('User not found');
  }

  const user = authData.data || authData;

  // Fetch user JWT secret from settings (or use env)
  let userJwtSecret;
  try {
    const setting = await settingService.getValue('auth', 'user_jwt_secret');
    userJwtSecret = setting || process.env.USER_JWT_SECRET || process.env.ADMIN_JWT_SECRET;
  } catch {
    userJwtSecret = process.env.USER_JWT_SECRET || process.env.ADMIN_JWT_SECRET;
  }

  // Generate an impersonation JWT that looks like a regular user token
  const impersonationToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role || 'user',
      type: 'access',
      impersonatedBy: adminId,
    },
    userJwtSecret,
    { expiresIn: '1h' },
  );

  // Audit log — always log impersonation
  await auditLogService.create(
    adminId,
    'user.impersonated',
    'user',
    userId,
    { userEmail: user.email, reason: req.body?.reason || 'Admin impersonation' },
    req,
  );

  logger.warn('Admin impersonated user', { adminId, userId, userEmail: user.email });

  return {
    impersonationToken,
    expiresIn: '1h',
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName || user.first_name,
      lastName: user.lastName || user.last_name,
    },
  };
}

module.exports = {
  listUsers,
  getUserDetail,
  suspendUser,
  activateUser,
  deleteUser,
  impersonateUser,
};
