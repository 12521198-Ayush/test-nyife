'use strict';

require('dotenv').config();

const { createLogger } = require('../../../shared');
const app = require('./app');
const db = require('./models');
const { getRedisClient } = require('./config/redis');
const { initProducer } = require('./kafka/producers');

const logger = createLogger('user-service');

const PORT = process.env.USER_SERVICE_PORT || 3002;

async function start() {
  try {
    // 1. Test database connection
    await db.sequelize.authenticate();
    logger.info('Database connection established', { database: db.sequelize.config.database });

    // 2. Sync models in development (use migrations in production)
    if (process.env.NODE_ENV === 'development') {
      await db.sequelize.sync({ alter: false });
      logger.info('Database models synchronised');
    }

    // 3. Connect Redis
    const redis = getRedisClient();
    await redis.ping();
    logger.info('Redis connection established');

    // 4. Init Kafka producer
    await initProducer();
    logger.info('Kafka producer initialised');

    // 5. Ensure uploads directory
    const fs = require('fs');
    const uploadDir = require('path').join(process.cwd(), process.env.UPLOAD_DIR || 'uploads', 'avatars');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
      logger.info('Uploads directory created', { path: uploadDir });
    }

    // 6. Start HTTP server
    app.listen(PORT, () => {
      logger.info(`User service running on port ${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      });
    });
  } catch (err) {
    logger.error('Failed to start user service', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

// Graceful shutdown
async function shutdown(signal) {
  logger.info(`${signal} received – shutting down gracefully`);
  try {
    await db.sequelize.close();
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
