'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const messageService = require('../services/message.service');

const logger = createLogger('message-service:controller');

/**
 * POST /send — Send a WhatsApp message (all types).
 */
async function sendMessage(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const userId = req.user.id;

    const message = await messageService.sendMessage(orgId, userId, req.body);

    // Emit via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`org:${orgId}`).emit('new_message', {
        messageId: message.id,
        organizationId: orgId,
        contactId: message.contactId,
        conversationId: message.conversationId,
        direction: 'outbound',
        messageType: message.messageType,
        content: message.content,
        status: message.status,
        createdAt: message.createdAt,
      });
    }

    return created(res, message, 'Message sent successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /send-template — Send a template message.
 */
async function sendTemplateMessage(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const userId = req.user.id;

    const message = await messageService.sendTemplateMessage(orgId, userId, req.body);

    const io = req.app.get('io');
    if (io) {
      io.to(`org:${orgId}`).emit('new_message', {
        messageId: message.id,
        organizationId: orgId,
        contactId: message.contactId,
        conversationId: message.conversationId,
        direction: 'outbound',
        messageType: 'template',
        content: message.content,
        status: message.status,
        createdAt: message.createdAt,
      });
    }

    return created(res, message, 'Template message sent successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /conversations/:contactId — Get messages for a contact (paginated, chronological).
 */
async function getConversation(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const { contactId } = req.params;
    const { page = 1, limit = 50, whatsappAccountId } = req.query;

    const { messages, total } = await messageService.getConversationMessages(
      contactId,
      orgId,
      { whatsappAccountId },
      Number(page),
      Number(limit),
    );

    return paginated(res, messages, total, page, limit, 'Conversation messages retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET / — List messages with filters (paginated).
 */
async function listMessages(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const {
      conversationId, contactId, direction, status, messageType,
      whatsappAccountId, campaignId, dateFrom, dateTo,
      page = 1, limit = 20,
    } = req.query;

    const { messages, total } = await messageService.listMessages(
      orgId,
      { conversationId, contactId, direction, status, messageType, whatsappAccountId, campaignId, dateFrom, dateTo },
      Number(page),
      Number(limit),
    );

    return paginated(res, messages, total, page, limit, 'Messages retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — Get single message with status history.
 */
async function getMessageDetail(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const message = await messageService.getMessageDetail(req.params.id, orgId);
    return success(res, message, 'Message retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/read — Mark message as read.
 */
async function markAsRead(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const message = await messageService.markAsRead(req.params.id, orgId);

    const io = req.app.get('io');
    if (io) {
      io.to(`org:${orgId}`).emit('message_status_updated', {
        messageId: message.id,
        status: 'read',
        conversationId: message.conversationId,
      });
    }

    return success(res, message, 'Message marked as read');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/retry — Retry a failed message.
 */
async function retryMessage(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const userId = req.user.id;
    const message = await messageService.retryMessage(req.params.id, orgId, userId);
    return success(res, message, 'Message retry initiated');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /media/upload — Upload media to Meta.
 */
async function uploadMedia(req, res, next) {
  try {
    if (!req.file) {
      return next(new (require('../../../../shared').ValidationError)('File is required'));
    }

    const { whatsappAccountId } = req.body;
    if (!whatsappAccountId) {
      return next(new (require('../../../../shared').ValidationError)('whatsappAccountId is required'));
    }

    const result = await messageService.uploadMedia(whatsappAccountId, req.file);
    return success(res, result, 'Media uploaded successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  sendMessage,
  sendTemplateMessage,
  getConversation,
  listMessages,
  getMessageDetail,
  markAsRead,
  retryMessage,
  uploadMedia,
};
