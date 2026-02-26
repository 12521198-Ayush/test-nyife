'use strict';

const crypto = require('crypto');
const axios = require('axios');
const { UnauthorizedError, createLogger } = require('../../../../shared');
const services = require('../config/services');

const logger = createLogger('api-gateway:apikey');

/**
 * Middleware that authenticates requests via the X-API-Key header.
 *
 * 1. Reads the raw API key from the header.
 * 2. SHA-256 hashes it (keys are stored hashed in the DB).
 * 3. Calls user-service to verify the hashed token.
 * 4. Attaches the returned user context to req.user.
 */
async function apiKeyMiddleware(req, _res, next) {
  try {
    const rawKey = req.headers['x-api-key'];
    if (!rawKey) {
      return next(); // No API key — fall through to JWT auth
    }

    const hashedKey = crypto.createHash('sha256').update(rawKey).digest('hex');

    const { data } = await axios.get(`${services.user}/api/v1/api-tokens/verify`, {
      headers: {
        'x-hashed-token': hashedKey,
        'x-request-id': req.id,
      },
      timeout: 5000,
    });

    if (!data.success || !data.data) {
      throw new UnauthorizedError('Invalid API key');
    }

    // Attach user context from the token owner
    req.user = {
      userId: data.data.userId,
      email: data.data.email,
      isSuperAdmin: data.data.isSuperAdmin || false,
    };
    req.apiKeyAuth = true; // flag for downstream middlewares

    logger.debug('API key authenticated', { userId: req.user.userId });

    return next();
  } catch (err) {
    if (err instanceof UnauthorizedError) return next(err);
    logger.error('API key verification failed', { error: err.message });
    return next(new UnauthorizedError('API key verification failed'));
  }
}

module.exports = { apiKeyMiddleware };
