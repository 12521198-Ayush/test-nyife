'use strict';

require('dotenv').config();

const { createLogger } = require('../../../shared');
const app = require('./app');
const { getRedisClient } = require('./config/redis');

const logger = createLogger('api-gateway');

const PORT = process.env.GATEWAY_PORT || 3000;

async function start() {
  try {
    // 1. Connect Redis (used by rate limiter, auth blacklist, RBAC cache)
    const redis = getRedisClient();
    await redis.ping();
    logger.info('Redis connection established');

    // 2. Start HTTP server
    const server = app.listen(PORT, () => {
      logger.info(`API Gateway running on port ${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      });
    });

    // Keep reference for graceful shutdown
    return server;
  } catch (err) {
    logger.error('Failed to start API Gateway', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

// ─── Graceful shutdown ─────────────────────────────────────────────────────
async function shutdown(signal) {
  logger.info(`${signal} received – shutting down gracefully`);
  try {
    const redis = getRedisClient();
    await redis.quit();
    logger.info('Connections closed');
  } catch (err) {
    logger.error('Error during shutdown', { error: err.message });
  }
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection', { reason: reason?.message || reason });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { error: err.message, stack: err.stack });
  process.exit(1);
});

start();
