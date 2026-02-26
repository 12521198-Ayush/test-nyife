'use strict';

const Joi = require('joi');
const { ValidationError } = require('../../../../shared');

function validate(schema) {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return next(new ValidationError('Validation failed', details));
    }
    req.body = value;
    return next();
  };
}

function validateQuery(schema) {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req.query, { abortEarly: false, stripUnknown: true });
    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return next(new ValidationError('Validation failed', details));
    }
    req.query = value;
    return next();
  };
}

// ─── Query Schemas ──────────────────────────────────────────────────────────

const dashboardQuery = Joi.object({
  timezone: Joi.string().max(50).default('UTC'),
});

const dateRangeQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
  groupBy: Joi.string().valid('hour', 'day', 'week', 'month').default('day'),
});

const messagesQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
  groupBy: Joi.string().valid('hour', 'day', 'week', 'month').default('day'),
});

const campaignsQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
});

const contactsQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
  groupBy: Joi.string().valid('day', 'week', 'month').default('day'),
});

const conversationsQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
});

const agentsQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
  userId: Joi.string().uuid(),
});

const walletQuery = Joi.object({
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
  groupBy: Joi.string().valid('day', 'week', 'month').default('day'),
});

const exportQuery = Joi.object({
  type: Joi.string().valid('messages', 'campaigns', 'contacts').required(),
  dateFrom: Joi.date().iso().required(),
  dateTo: Joi.date().iso().min(Joi.ref('dateFrom')).required(),
});

module.exports = {
  validate,
  validateQuery,
  dashboardQuery,
  dateRangeQuery,
  messagesQuery,
  campaignsQuery,
  contactsQuery,
  conversationsQuery,
  agentsQuery,
  walletQuery,
  exportQuery,
};
