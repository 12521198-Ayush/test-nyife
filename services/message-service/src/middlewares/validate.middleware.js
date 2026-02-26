'use strict';

const { ValidationError } = require('../../../../shared');

/**
 * Joi validation middleware factory.
 * @param {Object} schema - Joi schema object
 * @param {'body'|'query'|'params'} source - Request property to validate
 * @returns {Function} Express middleware
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const data = req[source];
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message.replace(/"/g, ''),
      }));
      return next(new ValidationError('Validation failed', details));
    }

    req[source] = value;
    return next();
  };
}

module.exports = { validate };
