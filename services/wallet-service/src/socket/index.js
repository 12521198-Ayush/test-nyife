'use strict';

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { createLogger } = require('../../../../shared');

const logger = createLogger('wallet-service:socket');

let io = null;

/**
 * Initialise Socket.IO on the HTTP server.
 * Clients join a room `user:<userId>` based on their JWT.
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    path: '/ws/wallet',
  });

  // Authentication middleware for Socket.IO
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token
        || socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      return next();
    } catch (err) {
      logger.warn('Socket.IO auth failed', { error: err.message });
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId } = socket;

    // Join user-specific room
    socket.join(`user:${userId}`);
    logger.info('Socket.IO client connected', { userId, socketId: socket.id });

    socket.on('disconnect', (reason) => {
      logger.info('Socket.IO client disconnected', { userId, socketId: socket.id, reason });
    });
  });

  logger.info('Socket.IO initialised at /ws/wallet');
  return io;
}

/**
 * Get the current Socket.IO instance.
 */
function getIO() {
  return io;
}

module.exports = { initSocket, getIO };
