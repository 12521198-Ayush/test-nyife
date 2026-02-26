'use strict';

const { AppError, createLogger } = require('../../../../shared');
const { error: errorResponse } = require('../../../../shared');

const logger = createLogger('admin-service:error-handler');

/**
 * Global error handling middleware.
 */
function errorHandler(err, req, res, _next) {
  // Known operational error (AppError subclass)
  if (err instanceof AppError) {
    logger.warn('Operational error', {
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
      path: req.originalUrl,
      method: req.method,
      requestId: req.id,
    });

    return errorResponse(res, err.statusCode, err.message, err.code, err.details);
  }

  // Sequelize validation errors
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    const details = err.errors
      ? err.errors.map((e) => ({ field: e.path, message: e.message }))
      : null;
    const statusCode = err.name === 'SequelizeUniqueConstraintError' ? 409 : 400;
    const code = err.name === 'SequelizeUniqueConstraintError' ? 'DUPLICATE_ENTRY' : 'VALIDATION_ERROR';

    logger.warn('Database validation error', {
      code,
      message: err.message,
      path: req.originalUrl,
      requestId: req.id,
    });

    return errorResponse(res, statusCode, err.message, code, details);
  }

  // Joi validation error
  if (err.isJoi) {
    const details = err.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
    logger.warn('Validation error', { path: req.originalUrl, details });
    return errorResponse(res, 400, 'Validation failed', 'VALIDATION_ERROR', details);
  }

  // Unknown / unexpected errors
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
    requestId: req.id,
  });

  return errorResponse(
    res,
    500,
    process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    'INTERNAL_ERROR',
  );
}

module.exports = { errorHandler };
