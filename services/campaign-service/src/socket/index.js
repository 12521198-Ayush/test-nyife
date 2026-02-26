'use strict';

const jwt = require('jsonwebtoken');
const { createLogger } = require('../../../../shared');

const logger = createLogger('campaign-service:socket');

/**
 * Initialise Socket.IO handlers for campaign progress.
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

    // Auto-join user room for campaign progress updates
    socket.join(`user:${user.id}`);

    // Auto-join organization room
    if (user.organizationId) {
      socket.join(`org:${user.organizationId}`);
    }

    // ─── Subscribe to campaign progress ────────────────────────────────
    socket.on('watch_campaign', (data) => {
      const { campaignId } = data;
      if (!campaignId) return;

      socket.join(`campaign:${campaignId}`);
      logger.info('User watching campaign', { userId: user.id, campaignId });
    });

    socket.on('unwatch_campaign', (data) => {
      const { campaignId } = data;
      if (!campaignId) return;

      socket.leave(`campaign:${campaignId}`);
      logger.info('User unwatching campaign', { userId: user.id, campaignId });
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
