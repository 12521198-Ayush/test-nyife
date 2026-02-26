'use strict';

const jwt = require('jsonwebtoken');
const { createLogger } = require('../../../../shared');
const conversationService = require('../services/conversation.service');

const logger = createLogger('chat-service:socket');

/**
 * Initialise Socket.IO handlers.
 * @param {import('socket.io').Server} io
 */
function initSocketIO(io) {
  // JWT authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      logger.warn('Socket connection attempt without token');
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: decoded.userId || decoded.id || decoded.sub,
        email: decoded.email,
        organizationId: decoded.organizationId || decoded.orgId,
      };
      return next();
    } catch (err) {
      logger.warn('Socket authentication failed', { error: err.message });
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket;

    logger.info('Socket connected', { userId: user.id, socketId: socket.id });

    // Auto-join user-specific room
    socket.join(`user:${user.id}`);

    // Auto-join organization room
    if (user.organizationId) {
      socket.join(`org:${user.organizationId}`);
    }

    // ─── Join a conversation room ─────────────────────────────────────
    socket.on('join_conversation', async (data) => {
      try {
        const { conversationId } = data;
        if (!conversationId) return;

        socket.join(`conversation:${conversationId}`);

        // Reset unread count when user views conversation
        await conversationService.resetUnread(conversationId);

        // Notify about unread reset
        if (user.organizationId) {
          io.to(`org:${user.organizationId}`).emit('unread_count_updated', {
            conversationId,
            unreadCount: 0,
          });
        }

        logger.info('User joined conversation room', {
          userId: user.id,
          conversationId,
        });
      } catch (err) {
        logger.error('Error joining conversation', { error: err.message });
      }
    });

    // ─── Leave a conversation room ────────────────────────────────────
    socket.on('leave_conversation', (data) => {
      const { conversationId } = data;
      if (!conversationId) return;

      socket.leave(`conversation:${conversationId}`);

      logger.info('User left conversation room', {
        userId: user.id,
        conversationId,
      });
    });

    // ─── Typing indicators ────────────────────────────────────────────
    socket.on('typing_start', (data) => {
      const { conversationId } = data;
      if (!conversationId) return;

      socket.to(`conversation:${conversationId}`).emit('user_typing', {
        conversationId,
        userId: user.id,
        email: user.email,
      });
    });

    socket.on('typing_stop', (data) => {
      const { conversationId } = data;
      if (!conversationId) return;

      socket.to(`conversation:${conversationId}`).emit('user_stopped_typing', {
        conversationId,
        userId: user.id,
      });
    });

    // ─── Disconnect ───────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', {
        userId: user.id,
        socketId: socket.id,
        reason,
      });
    });
  });

  logger.info('Socket.IO handlers initialised');
}

module.exports = { initSocketIO };
