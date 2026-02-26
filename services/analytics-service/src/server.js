'use strict';

require('dotenv').config();

const { createLogger } = require('../../../shared');
const { server } = require('./app');
const db = require('./models');
const { getRedisClient } = require('./config/redis');
const { startConsumers, stopConsumers } = require('./kafka/consumers');
const { scheduleDailyAggregation } = require('./jobs/dailyAggregation');

const logger = createLogger('analytics-service');

const PORT = process.env.PORT || 3016;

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

    // 4. Start Kafka consumers
    await startConsumers();
    logger.info('Kafka consumers started');

    // 5. Schedule daily aggregation cron job
    scheduleDailyAggregation();
    logger.info('Daily aggregation job scheduled');

    // 6. Start HTTP server
    server.listen(PORT, () => {
      logger.info(`Analytics service running on port ${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      });
    });
  } catch (err) {
    logger.error('Failed to start analytics service', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received — shutting down gracefully');
  try {
    await stopConsumers();
    await db.sequelize.close();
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
