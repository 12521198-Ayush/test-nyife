'use strict';

const { Op } = require('sequelize');
const { createLogger, NotFoundError } = require('../../../../shared');
const db = require('../models');

const logger = createLogger('chat-service:quick-reply-service');

const { QuickReply, sequelize } = db;

/**
 * List quick replies with optional filters.
 */
async function listQuickReplies(organizationId, filters = {}, page = 1, limit = 20) {
  const where = { organizationId };

  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.search) {
    where[Op.or] = [
      { shortcut: { [Op.like]: `%${filters.search}%` } },
      { content: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await QuickReply.findAndCountAll({
    where,
    order: [['usage_count', 'DESC'], ['created_at', 'DESC']],
    limit,
    offset,
  });

  return { quickReplies: rows, total: count };
}

/**
 * Get a single quick reply by ID.
 */
async function getQuickReplyById(quickReplyId, organizationId) {
  const quickReply = await QuickReply.findOne({
    where: { id: quickReplyId, organizationId },
  });

  if (!quickReply) {
    throw new NotFoundError('Quick reply not found');
  }

  return quickReply;
}

/**
 * Create a quick reply.
 */
async function createQuickReply(organizationId, userId, data) {
  const quickReply = await QuickReply.create({
    organizationId,
    userId,
    shortcut: data.shortcut,
    content: data.content,
    category: data.category || null,
  });

  logger.info('Quick reply created', { quickReplyId: quickReply.id });
  return quickReply;
}

/**
 * Update a quick reply.
 */
async function updateQuickReply(quickReplyId, organizationId, data) {
  const quickReply = await getQuickReplyById(quickReplyId, organizationId);

  const updates = {};
  if (data.shortcut !== undefined) updates.shortcut = data.shortcut;
  if (data.content !== undefined) updates.content = data.content;
  if (data.category !== undefined) updates.category = data.category;

  await quickReply.update(updates);
  logger.info('Quick reply updated', { quickReplyId });
  return quickReply;
}

/**
 * Delete a quick reply.
 */
async function deleteQuickReply(quickReplyId, organizationId) {
  const quickReply = await getQuickReplyById(quickReplyId, organizationId);
  await quickReply.destroy();
  logger.info('Quick reply deleted', { quickReplyId });
}

/**
 * Increment usage count atomically.
 */
async function incrementUsageCount(quickReplyId) {
  await QuickReply.update(
    { usageCount: sequelize.literal('usage_count + 1') },
    { where: { id: quickReplyId } },
  );
}

module.exports = {
  listQuickReplies,
  getQuickReplyById,
  createQuickReply,
  updateQuickReply,
  deleteQuickReply,
  incrementUsageCount,
};
