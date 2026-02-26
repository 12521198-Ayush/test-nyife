'use strict';

const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  NotFoundError,
  ConflictError,
} = require('../../../../shared');
const db = require('../models');

const logger = createLogger('contact-service:tag-service');

const { Tag } = db;

/**
 * Create a tag.
 */
async function createTag(data, organizationId) {
  const existing = await Tag.findOne({
    where: { organizationId, name: data.name },
  });
  if (existing) {
    throw new ConflictError('A tag with this name already exists in this organization');
  }

  const tag = await Tag.create({
    id: uuidv4(),
    organizationId,
    name: data.name,
    color: data.color || '#3B82F6',
  });

  return tag;
}

/**
 * List all tags for an organization.
 */
async function listTags(organizationId, { page = 1, limit = 100 } = {}) {
  const offset = (page - 1) * limit;

  const { rows, count } = await Tag.findAndCountAll({
    where: { organizationId },
    limit,
    offset,
    order: [['name', 'ASC']],
  });

  return { tags: rows, total: count, page, limit };
}

/**
 * Update a tag.
 */
async function updateTag(id, organizationId, data) {
  const tag = await Tag.findOne({
    where: { id, organizationId },
  });

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Check duplicate name (if name is being changed)
  if (data.name && data.name !== tag.name) {
    const existing = await Tag.findOne({
      where: { organizationId, name: data.name },
    });
    if (existing) {
      throw new ConflictError('A tag with this name already exists');
    }
  }

  await tag.update(data);
  return tag;
}

/**
 * Delete a tag.
 */
async function deleteTag(id, organizationId) {
  const tag = await Tag.findOne({
    where: { id, organizationId },
  });

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Remove all contact-tag associations
  await db.ContactTag.destroy({ where: { tagId: id } });

  await tag.destroy();
  return { id };
}

module.exports = {
  createTag,
  listTags,
  updateTag,
  deleteTag,
};
