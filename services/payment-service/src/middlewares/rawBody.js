'use strict';

/**
 * Middleware to capture the raw body for webhook signature verification.
 * Must be applied BEFORE express.json() on webhook routes.
 *
 * Usage:
 *   app.use('/api/v1/payments/webhooks', captureRawBody, express.json());
 *   — OR —
 *   Apply express.raw({ type: 'application/json' }) directly on webhook routes.
 *
 * This middleware works alongside express.json() by preserving req.rawBody.
 */
function captureRawBody(req, _res, next) {
  if (req.rawBody) {
    return next();
  }

  const chunks = [];

  req.on('data', (chunk) => {
    chunks.push(chunk);
  });

  req.on('end', () => {
    req.rawBody = Buffer.concat(chunks);
    next();
  });

  req.on('error', (err) => {
    next(err);
  });
}

module.exports = { captureRawBody };
