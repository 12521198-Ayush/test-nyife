'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const conversationService = require('../services/conversation.service');

const logger = createLogger('chat-service:conversation-controller');

/**
 * GET /conversations — list conversations with filters
 */
async function listConversations(req, res, next) {
  try {
    const organizationId = req.user.organizationId;
    const { status, assignedUserId, search, unread, page, limit } = req.query;

    const { conversations, total } = await conversationService.listConversations(
      organizationId,
      { status, assignedUserId, search, unread },
      page,
      limit,
    );

    return paginated(res, conversations, total, page, limit, 'Conversations retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /conversations/:id — get single conversation
 */
async function getConversation(req, res, next) {
  try {
    const conversation = await conversationService.getConversationById(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, conversation, 'Conversation retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /conversations/:id/resolve — resolve conversation
 */
async function resolveConversation(req, res, next) {
  try {
    const conversation = await conversationService.resolveConversation(
      req.params.id,
      req.user.organizationId,
      req.user.id,
    );

    // Emit Socket.IO event
    const io = req.app.get('io');
    if (io) {
      io.to(`conversation:${conversation.id}`).emit('conversation_updated', {
        conversationId: conversation.id,
        status: 'resolved',
      });
    }

    return success(res, conversation, 'Conversation resolved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /conversations/:id/reopen — reopen conversation
 */
async function reopenConversation(req, res, next) {
  try {
    const conversation = await conversationService.reopenConversation(
      req.params.id,
      req.user.organizationId,
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation:${conversation.id}`).emit('conversation_updated', {
        conversationId: conversation.id,
        status: 'open',
      });
    }

    return success(res, conversation, 'Conversation reopened');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /conversations/:id/assign — assign to agent
 */
async function assignConversation(req, res, next) {
  try {
    const { userId } = req.body;
    const conversation = await conversationService.assignConversation(
      req.params.id,
      req.user.organizationId,
      userId,
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation:${conversation.id}`).emit('agent_assigned', {
        conversationId: conversation.id,
        assignedUserId: userId,
      });

      // Notify the assigned user
      if (userId) {
        io.to(`user:${userId}`).emit('conversation_assigned', {
          conversationId: conversation.id,
          contactName: conversation.contactName,
          contactPhone: conversation.contactPhone,
        });
      }
    }

    return success(res, conversation, 'Conversation assigned');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /conversations/:id/tags — replace tags
 */
async function updateTags(req, res, next) {
  try {
    const conversation = await conversationService.setTags(
      req.params.id,
      req.user.organizationId,
      req.body.tags,
    );
    return success(res, conversation, 'Tags updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /conversations/:id/notes — list notes
 */
async function listNotes(req, res, next) {
  try {
    const notes = await conversationService.listNotes(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, notes, 'Notes retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /conversations/:id/notes — create note
 */
async function createNote(req, res, next) {
  try {
    const note = await conversationService.createNote(
      req.params.id,
      req.user.organizationId,
      req.user.id,
      req.body.content,
    );
    return created(res, note, 'Note created');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /conversations/:id/notes/:noteId — update note
 */
async function updateNote(req, res, next) {
  try {
    const note = await conversationService.updateNote(
      req.params.id,
      req.user.organizationId,
      req.params.noteId,
      req.body.content,
    );
    return success(res, note, 'Note updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /conversations/:id/notes/:noteId — delete note
 */
async function deleteNote(req, res, next) {
  try {
    await conversationService.deleteNote(
      req.params.id,
      req.user.organizationId,
      req.params.noteId,
    );
    return success(res, null, 'Note deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listConversations,
  getConversation,
  resolveConversation,
  reopenConversation,
  assignConversation,
  updateTags,
  listNotes,
  createNote,
  updateNote,
  deleteNote,
};
