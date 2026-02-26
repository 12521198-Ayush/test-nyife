'use strict';

const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  NotFoundError,
  ConflictError,
} = require('../../../../shared');
const db = require('../models');

const logger = createLogger('contact-service:group-service');

const { Group, GroupMember, Contact } = db;

/**
 * Create a group.
 */
async function createGroup(data, organizationId) {
  const group = await Group.create({
    id: uuidv4(),
    organizationId,
    name: data.name,
    description: data.description || null,
  });

  return group;
}

/**
 * List groups for an organization.
 */
async function listGroups(organizationId, { page = 1, limit = 20 } = {}) {
  const offset = (page - 1) * limit;

  const { rows, count } = await Group.findAndCountAll({
    where: { organizationId },
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });

  return { groups: rows, total: count, page, limit };
}

/**
 * Get a single group by ID with members.
 */
async function getGroupById(id, organizationId) {
  const group = await Group.findOne({
    where: { id, organizationId },
    include: [
      {
        model: Contact,
        as: 'members',
        attributes: ['id', 'firstName', 'lastName', 'phoneNumber', 'email'],
        through: { attributes: [] },
      },
    ],
  });

  if (!group) {
    throw new NotFoundError('Group not found');
  }

  return group;
}

/**
 * Update a group.
 */
async function updateGroup(id, organizationId, data) {
  const group = await Group.findOne({
    where: { id, organizationId },
  });

  if (!group) {
    throw new NotFoundError('Group not found');
  }

  await group.update(data);
  return group;
}

/**
 * Delete a group.
 */
async function deleteGroup(id, organizationId) {
  const group = await Group.findOne({
    where: { id, organizationId },
  });

  if (!group) {
    throw new NotFoundError('Group not found');
  }

  // Remove all memberships
  await GroupMember.destroy({ where: { groupId: id } });

  await group.destroy();
  return { id };
}

/**
 * Add members to a group.
 */
async function addMembers(groupId, organizationId, contactIds) {
  const group = await Group.findOne({
    where: { id: groupId, organizationId },
  });

  if (!group) {
    throw new NotFoundError('Group not found');
  }

  // Verify contacts belong to the same organization
  const contacts = await Contact.findAll({
    where: { id: contactIds, organizationId },
    attributes: ['id'],
  });

  if (contacts.length === 0) {
    throw new NotFoundError('No valid contacts found');
  }

  const validContactIds = contacts.map((c) => c.id);

  // Bulk create memberships (ignore duplicates)
  const memberships = validContactIds.map((contactId) => ({
    id: uuidv4(),
    groupId,
    contactId,
  }));

  let addedCount = 0;
  for (const membership of memberships) {
    try {
      await GroupMember.create(membership);
      addedCount++;
    } catch (err) {
      if (err.name !== 'SequelizeUniqueConstraintError') {
        throw err;
      }
      // Skip duplicates silently
      logger.info('Skipping duplicate group member', {
        groupId,
        contactId: membership.contactId,
      });
    }
  }

  // Update member count
  const memberCount = await GroupMember.count({ where: { groupId } });
  await group.update({ memberCount });

  return { addedCount, memberCount };
}

/**
 * Remove a member from a group.
 */
async function removeMember(groupId, organizationId, contactId) {
  const group = await Group.findOne({
    where: { id: groupId, organizationId },
  });

  if (!group) {
    throw new NotFoundError('Group not found');
  }

  const deleted = await GroupMember.destroy({
    where: { groupId, contactId },
  });

  if (!deleted) {
    throw new NotFoundError('Member not found in this group');
  }

  // Update member count
  const memberCount = await GroupMember.count({ where: { groupId } });
  await group.update({ memberCount });

  return { memberCount };
}

module.exports = {
  createGroup,
  listGroups,
  getGroupById,
  updateGroup,
  deleteGroup,
  addMembers,
  removeMember,
};
