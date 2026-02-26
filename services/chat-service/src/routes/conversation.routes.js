'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const {
  listConversationsQuery,
  conversationIdParam,
  assignConversationBody,
  updateTagsBody,
  createNoteBody,
  updateNoteBody,
  noteIdParam,
} = require('../utils/validators');
const conversationController = require('../controllers/conversation.controller');

const router = Router();

// List conversations with filters
router.get(
  '/',
  validate(listConversationsQuery, 'query'),
  conversationController.listConversations,
);

// Get single conversation
router.get(
  '/:id',
  validate(conversationIdParam, 'params'),
  conversationController.getConversation,
);

// Resolve conversation
router.put(
  '/:id/resolve',
  validate(conversationIdParam, 'params'),
  conversationController.resolveConversation,
);

// Reopen conversation
router.put(
  '/:id/reopen',
  validate(conversationIdParam, 'params'),
  conversationController.reopenConversation,
);

// Assign conversation to agent
router.put(
  '/:id/assign',
  validate(conversationIdParam, 'params'),
  validate(assignConversationBody, 'body'),
  conversationController.assignConversation,
);

// Update tags on conversation
router.put(
  '/:id/tags',
  validate(conversationIdParam, 'params'),
  validate(updateTagsBody, 'body'),
  conversationController.updateTags,
);

// List notes for conversation
router.get(
  '/:id/notes',
  validate(conversationIdParam, 'params'),
  conversationController.listNotes,
);

// Create note
router.post(
  '/:id/notes',
  validate(conversationIdParam, 'params'),
  validate(createNoteBody, 'body'),
  conversationController.createNote,
);

// Update note
router.put(
  '/:id/notes/:noteId',
  validate(noteIdParam, 'params'),
  validate(updateNoteBody, 'body'),
  conversationController.updateNote,
);

// Delete note
router.delete(
  '/:id/notes/:noteId',
  validate(noteIdParam, 'params'),
  conversationController.deleteNote,
);

module.exports = router;
