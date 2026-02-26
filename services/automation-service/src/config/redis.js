'use strict';

const Redis = require('ioredis');
const { createLogger } = require('../../../../shared');

const logger = createLogger('automation-service:redis');

let client = null;

function getRedisClient() {
  if (client) return client;

  client = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB) || 10,
    keyPrefix: 'automation:',
    retryStrategy(times) {
      const delay = Math.min(times * 200, 5000);
      return delay;
    },
    maxRetriesPerRequest: 3,
  });

  client.on('connect', () => {
    logger.info('Redis connected');
  });

  client.on('error', (err) => {
    logger.error('Redis connection error', { error: err.message });
  });

  client.on('close', () => {
    logger.warn('Redis connection closed');
  });

  return client;
}

module.exports = { getRedisClient };
