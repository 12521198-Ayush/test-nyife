'use strict';

const Joi = require('joi');

// ─── Conversation validators ────────────────────────────────────────────────

const listConversationsQuery = Joi.object({
  status: Joi.string().valid('open', 'resolved', 'closed').optional(),
  assignedUserId: Joi.string().uuid().optional(),
  search: Joi.string().max(255).optional(),
  unread: Joi.boolean().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const conversationIdParam = Joi.object({
  id: Joi.string().uuid().required(),
});

const assignConversationBody = Joi.object({
  userId: Joi.string().uuid().allow(null).required(),
});

const updateTagsBody = Joi.object({
  tags: Joi.array().items(
    Joi.object({
      tagName: Joi.string().max(100).required(),
      tagColor: Joi.string().max(20).default('#3B82F6'),
    }),
  ).required(),
});

const createNoteBody = Joi.object({
  content: Joi.string().min(1).max(5000).required(),
});

const updateNoteBody = Joi.object({
  content: Joi.string().min(1).max(5000).required(),
});

const noteIdParam = Joi.object({
  id: Joi.string().uuid().required(),
  noteId: Joi.string().uuid().required(),
});

// ─── Quick Reply validators ─────────────────────────────────────────────────

const createQuickReplyBody = Joi.object({
  shortcut: Joi.string().max(100).required(),
  content: Joi.string().min(1).max(5000).required(),
  category: Joi.string().max(100).optional().allow(null),
});

const updateQuickReplyBody = Joi.object({
  shortcut: Joi.string().max(100).optional(),
  content: Joi.string().min(1).max(5000).optional(),
  category: Joi.string().max(100).optional().allow(null),
});

const quickReplyIdParam = Joi.object({
  id: Joi.string().uuid().required(),
});

const listQuickRepliesQuery = Joi.object({
  category: Joi.string().max(100).optional(),
  search: Joi.string().max(255).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = {
  listConversationsQuery,
  conversationIdParam,
  assignConversationBody,
  updateTagsBody,
  createNoteBody,
  updateNoteBody,
  noteIdParam,
  createQuickReplyBody,
  updateQuickReplyBody,
  quickReplyIdParam,
  listQuickRepliesQuery,
};
