'use strict';

const { createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('organization-service:permission-service');

const CACHE_TTL = Number(process.env.PERMISSION_CACHE_TTL) || 300; // 5 minutes

/**
 * List all resources and their available actions (for RBAC UI).
 */
async function listResources(db) {
  return db.Resource.findAll({
    attributes: ['id', 'name', 'description', 'actions'],
    order: [['name', 'ASC']],
  });
}

/**
 * Check whether a user has a specific permission in an organization.
 * Returns { allowed: true/false, role, resource, action }.
 *
 * Implements Redis caching to avoid repeated DB lookups.
 */
async function checkPermission(db, userId, orgId, resource, action) {
  const redis = getRedisClient();
  const cacheKey = `perm:${orgId}:${userId}`;

  // 1. Try cache first
  const cached = await redis.get(cacheKey);
  if (cached) {
    const permissions = JSON.parse(cached);
    const allowed = !!(permissions[resource] && permissions[resource].includes(action));
    logger.debug('Permission check (cached)', { userId, orgId, resource, action, allowed });
    return { allowed, resource, action, cached: true };
  }

  // 2. Look up the member's role in the organization
  const member = await db.OrganizationMember.findOne({
    where: { organizationId: orgId, userId },
    include: [{ model: db.Role, as: 'role' }],
  });

  if (!member || !member.role) {
    logger.debug('Permission denied — not a member', { userId, orgId, resource, action });
    return { allowed: false, resource, action, reason: 'not_a_member' };
  }

  const permissions = member.role.permissions || {};

  // 3. Cache the permissions for this user/org combo
  await redis.set(cacheKey, JSON.stringify(permissions), 'EX', CACHE_TTL);

  // 4. Evaluate
  const allowed = !!(permissions[resource] && permissions[resource].includes(action));

  logger.debug('Permission check', {
    userId,
    orgId,
    resource,
    action,
    allowed,
    roleName: member.role.name,
  });

  return {
    allowed,
    resource,
    action,
    role: member.role.name,
  };
}

module.exports = {
  listResources,
  checkPermission,
};
