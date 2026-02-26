class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = null) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'RESOURCE_NOT_FOUND');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Duplicate entry') {
    super(message, 409, 'DUPLICATE_ENTRY');
  }
}

class PlanLimitError extends AppError {
  constructor(message = 'Plan limit reached') {
    super(message, 422, 'PLAN_LIMIT_REACHED');
  }
}

class InsufficientBalanceError extends AppError {
  constructor(message = 'Insufficient balance') {
    super(message, 422, 'INSUFFICIENT_BALANCE');
  }
}

class RateLimitError extends AppError {
  constructor(message = 'Too many requests') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

module.exports = {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  PlanLimitError,
  InsufficientBalanceError,
  RateLimitError,
};
