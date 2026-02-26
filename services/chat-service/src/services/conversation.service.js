'use strict';

const { Op } = require('sequelize');
const { createLogger, NotFoundError } = require('../../../../shared');
const db = require('../models');

const logger = createLogger('chat-service:conversation-service');

const { Conversation, ConversationTag, InternalNote, sequelize } = db;

// ─── Conversation CRUD ──────────────────────────────────────────────────────

/**
 * List conversations with filters, sorted by lastMessageAt DESC.
 */
async function listConversations(organizationId, filters = {}, page = 1, limit = 20) {
  const where = { organizationId };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.assignedUserId) {
    where.assignedUserId = filters.assignedUserId;
  }

  if (filters.unread) {
    where.unreadCount = { [Op.gt]: 0 };
  }

  if (filters.search) {
    where[Op.or] = [
      { contactName: { [Op.like]: `%${filters.search}%` } },
      { contactPhone: { [Op.like]: `%${filters.search}%` } },
      { lastMessageContent: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await Conversation.findAndCountAll({
    where,
    include: [
      { model: ConversationTag, as: 'tags', attributes: ['id', 'tagName', 'tagColor'] },
    ],
    order: [['last_message_at', 'DESC']],
    limit,
    offset,
    distinct: true,
  });

  return { conversations: rows, total: count };
}

/**
 * Get a single conversation by ID.
 */
async function getConversationById(conversationId, organizationId) {
  const conversation = await Conversation.findOne({
    where: { id: conversationId, organizationId },
    include: [
      { model: ConversationTag, as: 'tags', attributes: ['id', 'tagName', 'tagColor'] },
    ],
  });

  if (!conversation) {
    throw new NotFoundError('Conversation not found');
  }

  return conversation;
}

/**
 * Find or create a conversation for a contact + whatsapp account combination.
 */
async function getOrCreateConversation(organizationId, contactId, whatsappAccountId, contactPhone, contactName) {
  const [conversation, created] = await Conversation.findOrCreate({
    where: {
      organizationId,
      contactId,
      whatsappAccountId,
    },
    defaults: {
      organizationId,
      contactId,
      whatsappAccountId,
      contactPhone,
      contactName: contactName || contactPhone,
      status: 'open',
      unreadCount: 0,
    },
  });

  if (!created) {
    // Update contact info if changed
    const updates = {};
    if (contactPhone && contactPhone !== conversation.contactPhone) updates.contactPhone = contactPhone;
    if (contactName && contactName !== conversation.contactName) updates.contactName = contactName;
    if (Object.keys(updates).length > 0) {
      await conversation.update(updates);
    }
  }

  logger.info('Conversation getOrCreate', { conversationId: conversation.id, created });

  return { conversation, created };
}

/**
 * Update last message fields on a conversation.
 */
async function updateLastMessage(conversationId, content, direction) {
  const [affectedRows] = await Conversation.update(
    {
      lastMessageContent: content,
      lastMessageAt: new Date(),
      lastMessageDirection: direction,
      status: 'open', // Reopen if resolved when new message arrives
    },
    { where: { id: conversationId } },
  );

  if (affectedRows === 0) {
    logger.warn('updateLastMessage: conversation not found', { conversationId });
  }

  return affectedRows;
}

/**
 * Increment unread count atomically.
 */
async function incrementUnread(conversationId) {
  await Conversation.update(
    { unreadCount: sequelize.literal('unread_count + 1') },
    { where: { id: conversationId } },
  );
}

/**
 * Reset unread count to 0.
 */
async function resetUnread(conversationId) {
  await Conversation.update(
    { unreadCount: 0 },
    { where: { id: conversationId } },
  );
}

/**
 * Assign a conversation to an agent.
 */
async function assignConversation(conversationId, organizationId, userId) {
  const conversation = await getConversationById(conversationId, organizationId);
  await conversation.update({ assignedUserId: userId });
  logger.info('Conversation assigned', { conversationId, userId });
  return conversation.reload();
}

/**
 * Resolve a conversation.
 */
async function resolveConversation(conversationId, organizationId, userId) {
  const conversation = await getConversationById(conversationId, organizationId);
  await conversation.update({
    status: 'resolved',
    resolvedAt: new Date(),
    resolvedBy: userId,
  });
  logger.info('Conversation resolved', { conversationId, userId });
  return conversation.reload();
}

/**
 * Reopen a conversation.
 */
async function reopenConversation(conversationId, organizationId) {
  const conversation = await getConversationById(conversationId, organizationId);
  await conversation.update({
    status: 'open',
    resolvedAt: null,
    resolvedBy: null,
  });
  logger.info('Conversation reopened', { conversationId });
  return conversation.reload();
}

// ─── Tags ────────────────────────────────────────────────────────────────────

/**
 * Replace all tags on a conversation.
 */
async function setTags(conversationId, organizationId, tags) {
  const conversation = await getConversationById(conversationId, organizationId);

  await sequelize.transaction(async (t) => {
    // Remove existing tags
    await ConversationTag.destroy({ where: { conversationId }, transaction: t });

    // Create new tags
    if (tags && tags.length > 0) {
      const tagRecords = tags.map((tag) => ({
        conversationId,
        tagName: tag.tagName,
        tagColor: tag.tagColor || '#3B82F6',
      }));
      await ConversationTag.bulkCreate(tagRecords, { transaction: t });
    }
  });

  return conversation.reload({ include: [{ model: ConversationTag, as: 'tags' }] });
}

// ─── Internal Notes ──────────────────────────────────────────────────────────

/**
 * List notes for a conversation.
 */
async function listNotes(conversationId, organizationId) {
  // Verify conversation belongs to org
  await getConversationById(conversationId, organizationId);

  const notes = await InternalNote.findAll({
    where: { conversationId },
    order: [['created_at', 'DESC']],
  });

  return notes;
}

/**
 * Create a note on a conversation.
 */
async function createNote(conversationId, organizationId, userId, content) {
  await getConversationById(conversationId, organizationId);

  const note = await InternalNote.create({
    conversationId,
    userId,
    content,
  });

  logger.info('Internal note created', { noteId: note.id, conversationId });
  return note;
}

/**
 * Update a note.
 */
async function updateNote(conversationId, organizationId, noteId, content) {
  await getConversationById(conversationId, organizationId);

  const note = await InternalNote.findOne({
    where: { id: noteId, conversationId },
  });

  if (!note) {
    throw new NotFoundError('Note not found');
  }

  await note.update({ content });
  return note;
}

/**
 * Delete a note.
 */
async function deleteNote(conversationId, organizationId, noteId) {
  await getConversationById(conversationId, organizationId);

  const note = await InternalNote.findOne({
    where: { id: noteId, conversationId },
  });

  if (!note) {
    throw new NotFoundError('Note not found');
  }

  await note.destroy();
  logger.info('Internal note deleted', { noteId, conversationId });
}

module.exports = {
  listConversations,
  getConversationById,
  getOrCreateConversation,
  updateLastMessage,
  incrementUnread,
  resetUnread,
  assignConversation,
  resolveConversation,
  reopenConversation,
  setTags,
  listNotes,
  createNote,
  updateNote,
  deleteNote,
};
