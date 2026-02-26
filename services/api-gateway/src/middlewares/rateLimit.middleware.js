'use strict';

const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis').default;
const { getRedisClient } = require('../config/redis');
const { createLogger } = require('../../../../shared');

const logger = createLogger('api-gateway:ratelimit');

/**
 * Helper — builds a rate limiter backed by Redis.
 */
function createLimiter({ windowMs, max, keyGenerator, prefix, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: message || 'Too many requests, please try again later.',
      },
    },
    handler: (req, res, _next, options) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        path: req.path,
        userId: req.user?.userId,
      });
      res.status(options.statusCode).json(options.message);
    },
    store: new RedisStore({
      sendCommand: (...args) => getRedisClient().call(...args),
      prefix: `rl:${prefix}:`,
    }),
  });
}

/**
 * General API limiter — 100 requests per minute per authenticated user (or IP).
 */
const apiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 100,
  prefix: 'api',
  keyGenerator: (req) => req.user?.userId || req.ip,
  message: 'Too many requests, please try again later.',
});

/**
 * Auth limiter — 5 requests per 15 minutes per IP (login, register, forgot-password).
 */
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  prefix: 'auth',
  keyGenerator: (req) => req.ip,
  message: 'Too many authentication attempts, please try again later.',
});

/**
 * Webhook limiter — 1000 requests per minute per WABA (WhatsApp Business Account).
 * The WABA ID is expected in the request body or query.
 */
const webhookLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 1000,
  prefix: 'webhook',
  keyGenerator: (req) =>
    req.body?.entry?.[0]?.id || req.query?.hub_challenge || req.ip,
  message: 'Webhook rate limit exceeded.',
});

module.exports = { apiLimiter, authLimiter, webhookLimiter };
