const { v4: uuidv4 } = require('uuid');

function success(res, data, message = 'Success', statusCode = 200, meta = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: res.req?.id || uuidv4(),
      ...meta,
    },
  });
}

function created(res, data, message = 'Created successfully') {
  return success(res, data, message, 201);
}

function paginated(res, data, total, page, limit, message = 'Success') {
  return res.status(200).json({
    success: true,
    data,
    message,
    meta: {
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / limit),
      timestamp: new Date().toISOString(),
      requestId: res.req?.id || uuidv4(),
    },
  });
}

function error(res, statusCode = 500, message = 'Internal server error', code = 'INTERNAL_ERROR', details = null) {
  return res.status(statusCode).json({
    success: false,
    error: { code, message, details },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: res.req?.id || uuidv4(),
    },
  });
}

module.exports = { success, created, paginated, error };
