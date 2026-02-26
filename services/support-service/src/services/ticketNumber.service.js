'use strict';

const { createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('support-service:ticket-number');

const COUNTER_KEY = 'ticket_counter';

/**
 * Generate the next sequential ticket number using Redis INCR.
 * Format: TKT-000001, TKT-000002, ...
 */
async function generateTicketNumber() {
  const redis = getRedisClient();

  try {
    const counter = await redis.incr(COUNTER_KEY);
    const ticketNumber = `TKT-${String(counter).padStart(6, '0')}`;
    logger.debug('Generated ticket number', { ticketNumber, counter });
    return ticketNumber;
  } catch (err) {
    logger.error('Failed to generate ticket number from Redis', { error: err.message });
    // Fallback: generate from timestamp + random
    const fallback = `TKT-${Date.now().toString(36).toUpperCase()}`;
    logger.warn('Using fallback ticket number', { ticketNumber: fallback });
    return fallback;
  }
}

/**
 * Get current counter value (for admin info).
 */
async function getCurrentCounter() {
  const redis = getRedisClient();
  const val = await redis.get(COUNTER_KEY);
  return Number(val) || 0;
}

module.exports = { generateTicketNumber, getCurrentCounter };
