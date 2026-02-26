'use strict';

const jwt = require('jsonwebtoken');
const { createLogger } = require('../../../../shared');

const logger = createLogger('message-service:socket');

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
    socket.on('join_conversation', (data) => {
      const { conversationId } = data;
      if (!conversationId) return;

      socket.join(`conversation:${conversationId}`);

      logger.info('User joined conversation room', {
        userId: user.id,
        conversationId,
      });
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
