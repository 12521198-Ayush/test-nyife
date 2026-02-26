'use strict';

const jwt = require('jsonwebtoken');
const { createLogger } = require('../../../../shared');

const logger = createLogger('support-service:socket');

/**
 * Initialise Socket.IO handlers for real-time ticket updates.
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

    // Auto-join user room for ticket updates
    socket.join(`user:${user.id}`);

    // Auto-join organization room
    if (user.organizationId) {
      socket.join(`org:${user.organizationId}`);
    }

    // Watch a specific ticket
    socket.on('watch_ticket', (data) => {
      const { ticketId } = data || {};
      if (ticketId) {
        socket.join(`ticket:${ticketId}`);
        logger.debug('User watching ticket', { userId: user.id, ticketId });
      }
    });

    // Stop watching a ticket
    socket.on('unwatch_ticket', (data) => {
      const { ticketId } = data || {};
      if (ticketId) {
        socket.leave(`ticket:${ticketId}`);
        logger.debug('User unwatching ticket', { userId: user.id, ticketId });
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { userId: user.id, socketId: socket.id, reason });
    });

    socket.on('error', (err) => {
      logger.error('Socket error', { userId: user.id, error: err.message });
    });
  });

  logger.info('Socket.IO initialised');
}

/**
 * Emit ticket_updated event to relevant rooms.
 */
function emitTicketUpdated(io, ticket) {
  const payload = {
    ticketId: ticket.id,
    ticketNumber: ticket.ticketNumber,
    status: ticket.status,
    priority: ticket.priority,
    updatedAt: ticket.updatedAt,
  };

  io.to(`user:${ticket.userId}`).emit('ticket_updated', payload);
  io.to(`ticket:${ticket.id}`).emit('ticket_updated', payload);
}

/**
 * Emit new_ticket_reply event to relevant rooms.
 */
function emitNewTicketReply(io, ticket, message) {
  const payload = {
    ticketId: ticket.id,
    ticketNumber: ticket.ticketNumber,
    messageId: message.id,
    senderType: message.senderType,
    content: message.content,
    createdAt: message.createdAt,
  };

  io.to(`user:${ticket.userId}`).emit('new_ticket_reply', payload);
  io.to(`ticket:${ticket.id}`).emit('new_ticket_reply', payload);
}

module.exports = { initSocketIO, emitTicketUpdated, emitNewTicketReply };
