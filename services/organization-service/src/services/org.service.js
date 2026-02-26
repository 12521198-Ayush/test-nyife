'use strict';

const { v4: uuidv4 } = require('uuid');
const {
  NotFoundError, ConflictError, ForbiddenError, createLogger,
  kafka: kafkaTopics,
} = require('../../../../shared');
const { publishEvent } = require('../kafka/producers');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('organization-service:org-service');

// Well-known system role IDs (match seeder)
const SYSTEM_OWNER_ROLE_ID = '00000000-0000-4000-a000-000000000001';

/**
 * Create a new organization and assign the creator as owner.
 */
async function createOrganization(db, userId, data) {
  const { name, slug, description, logoUrl, settings } = data;

  // Check slug uniqueness
  const existing = await db.Organization.findOne({ where: { slug } });
  if (existing) {
    throw new ConflictError(`Organization with slug "${slug}" already exists`);
  }

  const transaction = await db.sequelize.transaction();

  try {
    // Create the organization
    const org = await db.Organization.create({
      name,
      slug,
      description: description || null,
      logoUrl: logoUrl || null,
      ownerId: userId,
      settings: settings || {},
    }, { transaction });

    // Add creator as owner member
    await db.OrganizationMember.create({
      organizationId: org.id,
      userId,
      roleId: SYSTEM_OWNER_ROLE_ID,
      isOwner: true,
      joinedAt: new Date(),
    }, { transaction });

    await transaction.commit();

    logger.info('Organization created', { orgId: org.id, slug, userId });

    return org;
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
}

/**
 * List organizations the user is a member of.
 */
async function listOrganizations(db, userId) {
  const memberships = await db.OrganizationMember.findAll({
    where: { userId },
    include: [
      {
        model: db.Organization,
        as: 'organization',
        attributes: ['id', 'name', 'slug', 'description', 'logoUrl', 'ownerId', 'settings', 'createdAt'],
      },
      {
        model: db.Role,
        as: 'role',
        attributes: ['id', 'name'],
      },
    ],
    order: [[{ model: db.Organization, as: 'organization' }, 'created_at', 'DESC']],
  });

  return memberships.map((m) => ({
    ...m.organization.toJSON(),
    membership: {
      memberId: m.id,
      roleId: m.roleId,
      roleName: m.role ? m.role.name : null,
      isOwner: m.isOwner,
      joinedAt: m.joinedAt,
    },
  }));
}

/**
 * Get a single organization by ID.
 */
async function getOrganization(db, orgId) {
  const org = await db.Organization.findByPk(orgId, {
    include: [
      {
        model: db.OrganizationMember,
        as: 'members',
        include: [{ model: db.Role, as: 'role', attributes: ['id', 'name'] }],
      },
    ],
  });

  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  return org;
}

/**
 * Update an organization.
 */
async function updateOrganization(db, orgId, userId, data) {
  const org = await db.Organization.findByPk(orgId);

  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  // Only owner can update org details
  if (org.ownerId !== userId) {
    const member = await db.OrganizationMember.findOne({
      where: { organizationId: orgId, userId },
      include: [{ model: db.Role, as: 'role' }],
    });

    if (!member || !member.role) {
      throw new ForbiddenError('You are not a member of this organization');
    }

    const perms = member.role.permissions || {};
    if (!perms.settings || !perms.settings.includes('update')) {
      throw new ForbiddenError('You do not have permission to update this organization');
    }
  }

  await org.update(data);

  logger.info('Organization updated', { orgId, userId, fields: Object.keys(data) });

  return org.reload();
}

/**
 * Soft-delete an organization. Only the owner can do this.
 */
async function deleteOrganization(db, orgId, userId) {
  const org = await db.Organization.findByPk(orgId);

  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  if (org.ownerId !== userId) {
    throw new ForbiddenError('Only the organization owner can delete it');
  }

  await org.destroy(); // paranoid soft-delete

  // Invalidate all permission caches for this org
  const redis = getRedisClient();
  const keys = await redis.keys(`perm:${orgId}:*`);
  if (keys.length) {
    await redis.del(...keys);
  }

  logger.info('Organization deleted', { orgId, userId });

  return { id: orgId, deleted: true };
}

/**
 * Add a member to an organization.
 */
async function addMember(db, orgId, inviterId, data) {
  const { userId, roleId } = data;

  const org = await db.Organization.findByPk(orgId);
  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  // Check role exists
  const role = await db.Role.findByPk(roleId);
  if (!role) {
    throw new NotFoundError('Role not found');
  }

  // Check not already a member
  const existing = await db.OrganizationMember.findOne({
    where: { organizationId: orgId, userId },
  });
  if (existing) {
    throw new ConflictError('User is already a member of this organization');
  }

  const member = await db.OrganizationMember.create({
    organizationId: orgId,
    userId,
    roleId,
    isOwner: false,
    invitedBy: inviterId,
    invitedAt: new Date(),
    joinedAt: new Date(),
  });

  // Publish Kafka event
  await publishEvent(kafkaTopics.ORG_MEMBER_INVITED, orgId, {
    organizationId: orgId,
    userId,
    roleId,
    invitedBy: inviterId,
  });

  logger.info('Member added to organization', { orgId, userId, roleId });

  return db.OrganizationMember.findByPk(member.id, {
    include: [{ model: db.Role, as: 'role', attributes: ['id', 'name'] }],
  });
}

/**
 * List members of an organization.
 */
async function listMembers(db, orgId) {
  const org = await db.Organization.findByPk(orgId);
  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  return db.OrganizationMember.findAll({
    where: { organizationId: orgId },
    include: [{ model: db.Role, as: 'role', attributes: ['id', 'name'] }],
    order: [['joinedAt', 'ASC']],
  });
}

/**
 * Update a member's role.
 */
async function updateMemberRole(db, orgId, memberId, data) {
  const member = await db.OrganizationMember.findOne({
    where: { id: memberId, organizationId: orgId },
  });

  if (!member) {
    throw new NotFoundError('Member not found in this organization');
  }

  if (member.isOwner) {
    throw new ForbiddenError('Cannot change the role of the organization owner');
  }

  // Check new role exists
  const role = await db.Role.findByPk(data.roleId);
  if (!role) {
    throw new NotFoundError('Role not found');
  }

  await member.update({ roleId: data.roleId });

  // Invalidate permission cache for this user in this org
  const redis = getRedisClient();
  await redis.del(`perm:${orgId}:${member.userId}`);

  logger.info('Member role updated', { orgId, memberId, newRoleId: data.roleId });

  return member.reload({
    include: [{ model: db.Role, as: 'role', attributes: ['id', 'name'] }],
  });
}

/**
 * Remove a member from the organization.
 */
async function removeMember(db, orgId, memberId, requesterId) {
  const member = await db.OrganizationMember.findOne({
    where: { id: memberId, organizationId: orgId },
  });

  if (!member) {
    throw new NotFoundError('Member not found in this organization');
  }

  if (member.isOwner) {
    throw new ForbiddenError('Cannot remove the organization owner');
  }

  const removedUserId = member.userId;
  await member.destroy();

  // Invalidate permission cache
  const redis = getRedisClient();
  await redis.del(`perm:${orgId}:${removedUserId}`);

  // Publish Kafka event
  await publishEvent(kafkaTopics.ORG_MEMBER_REMOVED, orgId, {
    organizationId: orgId,
    userId: removedUserId,
    removedBy: requesterId,
  });

  logger.info('Member removed from organization', { orgId, memberId, removedUserId });

  return { id: memberId, removed: true };
}

module.exports = {
  createOrganization,
  listOrganizations,
  getOrganization,
  updateOrganization,
  deleteOrganization,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
};
