'use strict';

const { AppError, createLogger } = require('../../../../shared');

const logger = createLogger('api-gateway:error');

/**
 * Global error-handling middleware.
 * Must have 4 arguments so Express treats it as an error handler.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // Default to 500
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';

  if (statusCode >= 500) {
    logger.error('Unhandled error', {
      error: err.message,
      stack: err.stack,
      path: req.originalUrl,
      method: req.method,
      requestId: req.id,
    });
  } else {
    logger.warn('Client error', {
      error: err.message,
      code,
      path: req.originalUrl,
      method: req.method,
      requestId: req.id,
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message,
      details: err.details || null,
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.id,
    },
  });
}

module.exports = { errorHandler };
