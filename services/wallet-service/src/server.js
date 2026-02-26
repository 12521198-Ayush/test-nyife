'use strict';

require('dotenv').config();

const http = require('http');
const { createLogger } = require('../../../shared');
const app = require('./app');
const db = require('./models');
const { getRedisClient } = require('./config/redis');
const { initProducer } = require('./kafka/producers');
const { startConsumer, stopConsumer } = require('./kafka/consumers');
const { initSocket } = require('./socket');
const { initController } = require('./controllers/wallet.controller');

const logger = createLogger('wallet-service');

const PORT = process.env.WALLET_SERVICE_PORT || 3005;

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
    await initProducer();
    logger.info('Kafka producer initialised');

    // 5. Create HTTP server and init Socket.IO
    const server = http.createServer(app);
    const io = initSocket(server);

    // 6. Initialise controller with Socket.IO instance
    initController(io);

    // 7. Start Kafka consumer with Socket.IO for real-time updates
    await startConsumer(db, io);
    logger.info('Kafka consumer started');

    // 8. Start HTTP + WebSocket server
    server.listen(PORT, () => {
      logger.info(`Wallet service running on port ${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      });
    });
  } catch (err) {
    logger.error('Failed to start wallet service', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`${signal} received – shutting down gracefully`);
  try {
    await stopConsumer();
    await db.sequelize.close();
    const redis = getRedisClient();
    await redis.quit();
    logger.info('Connections closed');
  } catch (err) {
    logger.error('Error during shutdown', { error: err.message });
  }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
