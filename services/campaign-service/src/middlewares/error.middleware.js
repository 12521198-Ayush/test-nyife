'use strict';

const { AppError, createLogger, error: errorResponse } = require('../../../../shared');

const logger = createLogger('campaign-service:error-handler');

/**
 * Global error handling middleware.
 */
function errorHandler(err, req, res, _next) {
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

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return errorResponse(res, 413, 'File too large', 'FILE_TOO_LARGE');
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return errorResponse(res, 400, 'Unexpected file field', 'UNEXPECTED_FILE');
  }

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
