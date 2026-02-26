'use strict';

const Joi = require('joi');
const { ValidationError } = require('../../../../shared');

// ─── Helper ─────────────────────────────────────────────────────────────────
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

// ─── Schemas ────────────────────────────────────────────────────────────────

const createTicketSchema = Joi.object({
  subject: Joi.string().min(3).max(500).required(),
  category: Joi.string().valid('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other').default('other'),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
  content: Joi.string().min(1).max(10000).required(),
});

const updateTicketSchema = Joi.object({
  subject: Joi.string().min(3).max(500),
  category: Joi.string().valid('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other'),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent'),
}).min(1);

const addMessageSchema = Joi.object({
  content: Joi.string().min(1).max(10000).required(),
});

const adminMessageSchema = Joi.object({
  content: Joi.string().min(1).max(10000).required(),
  isInternal: Joi.boolean().default(false),
});

const rateTicketSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().max(2000).allow('', null).optional(),
});

const assignTicketSchema = Joi.object({
  adminId: Joi.string().uuid().required(),
});

const updateStatusSchema = Joi.object({
  status: Joi.string().valid('open', 'in_progress', 'waiting_on_customer', 'waiting_on_support', 'resolved', 'closed').required(),
});

const listTicketsQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid('open', 'in_progress', 'waiting_on_customer', 'waiting_on_support', 'resolved', 'closed'),
  category: Joi.string().valid('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other'),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent'),
  search: Joi.string().max(200),
});

const adminListQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid('open', 'in_progress', 'waiting_on_customer', 'waiting_on_support', 'resolved', 'closed'),
  category: Joi.string().valid('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other'),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent'),
  organizationId: Joi.string().uuid(),
  assignedAdminId: Joi.string().uuid(),
  search: Joi.string().max(200),
});

module.exports = {
  validate,
  validateQuery,
  createTicketSchema,
  updateTicketSchema,
  addMessageSchema,
  adminMessageSchema,
  rateTicketSchema,
  assignTicketSchema,
  updateStatusSchema,
  listTicketsQuery,
  adminListQuery,
};
