'use strict';

const { NotFoundError, ForbiddenError, ConflictError, createLogger } = require('../../../../shared');

const logger = createLogger('organization-service:role-service');

/**
 * List roles available in an organization (system roles + org custom roles).
 */
async function listRoles(db, orgId) {
  const { Op } = db.Sequelize;

  return db.Role.findAll({
    where: {
      [Op.or]: [
        { organizationId: orgId },
        { isSystem: true },
      ],
    },
    order: [['isSystem', 'DESC'], ['name', 'ASC']],
  });
}

/**
 * Get a single role by ID.
 */
async function getRole(db, roleId) {
  const role = await db.Role.findByPk(roleId);

  if (!role) {
    throw new NotFoundError('Role not found');
  }

  return role;
}

/**
 * Create a custom role within an organization.
 */
async function createRole(db, orgId, data) {
  const { name, description, permissions } = data;

  // Check uniqueness within org
  const existing = await db.Role.findOne({
    where: { organizationId: orgId, name },
  });
  if (existing) {
    throw new ConflictError(`Role "${name}" already exists in this organization`);
  }

  const role = await db.Role.create({
    organizationId: orgId,
    name,
    description: description || null,
    isSystem: false,
    permissions,
  });

  logger.info('Custom role created', { orgId, roleId: role.id, name });

  return role;
}

/**
 * Update a custom role. System roles cannot be edited.
 */
async function updateRole(db, roleId, data) {
  const role = await db.Role.findByPk(roleId);

  if (!role) {
    throw new NotFoundError('Role not found');
  }

  if (role.isSystem) {
    throw new ForbiddenError('System roles cannot be modified');
  }

  await role.update(data);

  logger.info('Role updated', { roleId, fields: Object.keys(data) });

  return role.reload();
}

/**
 * Delete a custom role. System roles cannot be deleted.
 */
async function deleteRole(db, roleId) {
  const role = await db.Role.findByPk(roleId);

  if (!role) {
    throw new NotFoundError('Role not found');
  }

  if (role.isSystem) {
    throw new ForbiddenError('System roles cannot be deleted');
  }

  // Check if any members use this role
  const membersCount = await db.OrganizationMember.count({ where: { roleId } });
  if (membersCount > 0) {
    throw new ConflictError(`Cannot delete role — ${membersCount} member(s) are still assigned to it`);
  }

  await role.destroy();

  logger.info('Role deleted', { roleId });

  return { id: roleId, deleted: true };
}

module.exports = {
  listRoles,
  getRole,
  createRole,
  updateRole,
  deleteRole,
};
