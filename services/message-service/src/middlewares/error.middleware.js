'use strict';

const { AppError, createLogger, error: errorResponse } = require('../../../../shared');

const logger = createLogger('message-service:error-handler');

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

  // Axios errors (Meta API / internal service calls)
  if (err.isAxiosError) {
    const apiError = err.response?.data?.error;
    logger.error('Upstream API error', {
      status: err.response?.status,
      apiError,
      path: req.originalUrl,
      requestId: req.id,
    });

    return errorResponse(
      res,
      err.response?.status || 502,
      apiError?.message || 'Upstream API request failed',
      'UPSTREAM_API_ERROR',
      apiError,
    );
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
