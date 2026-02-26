'use strict';

require('dotenv').config();

const { createLogger } = require('../../../shared');
const { server, io } = require('./app');
const db = require('./models');
const { getRedisClient } = require('./config/redis');
const { connectProducer } = require('./config/kafka');
const { startConsumers, setSocketIO } = require('./kafka/consumers');
const { startEmailProcessor, stopEmailProcessor } = require('./jobs/emailProcessor');

const logger = createLogger('notification-service');

const PORT = process.env.PORT || 3014;

async function start() {
  try {
    // 1. Test database connection
    await db.sequelize.authenticate();
    logger.info('Database connection established', { database: db.sequelize.config.database });

    // 2. Sync models in development
    if (process.env.NODE_ENV === 'development') {
      await db.sequelize.sync({ alter: false });
      logger.info('Database models synchronised');
    }

    // 3. Connect Redis
    const redis = getRedisClient();
    await redis.ping();
    logger.info('Redis connection established');

    // 4. Init Kafka producer
    await connectProducer();
    logger.info('Kafka producer initialised');

    // 5. Pass Socket.IO to Kafka consumers & notification service
    setSocketIO(io);

    // 6. Start Kafka consumers
    await startConsumers();
    logger.info('Kafka consumers started');

    // 7. Start email processor job
    startEmailProcessor();
    logger.info('Email processor started');

    // 8. Start HTTP + Socket.IO server
    server.listen(PORT, () => {
      logger.info(`Notification service running on port ${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      });
    });
  } catch (err) {
    logger.error('Failed to start notification service', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received — shutting down gracefully');
  try {
    // Stop email processor
    stopEmailProcessor();

    // Stop Kafka consumers
    const { stopConsumers } = require('./kafka/consumers');
    await stopConsumers();

    // Close Socket.IO connections
    io.close();

    // Close database
    await db.sequelize.close();

    // Close Redis
    const redis = getRedisClient();
    await redis.quit();

    logger.info('Cleanup complete');
  } catch (err) {
    logger.error('Error during shutdown', { error: err.message });
  }
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection', { reason: reason?.message || reason });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { error: err.message, stack: err.stack });
  process.exit(1);
});

start();
