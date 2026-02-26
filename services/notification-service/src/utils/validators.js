'use strict';

const Joi = require('joi');

// ─── Notification Schemas ──────────────────────────────────────────────────

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  isRead: Joi.string().valid('true', 'false').allow(null).default(null),
  category: Joi.string().valid('message', 'campaign', 'payment', 'subscription', 'system', 'support', 'contact').allow(null).default(null),
});

const updatePreferencesSchema = Joi.object({
  emailEnabled: Joi.boolean(),
  inAppEnabled: Joi.boolean(),
  categories: Joi.object().pattern(
    Joi.string(),
    Joi.object({
      email: Joi.boolean().required(),
      inApp: Joi.boolean().required(),
    }),
  ),
  quietHoursEnabled: Joi.boolean(),
  quietHoursStart: Joi.string().pattern(/^\d{2}:\d{2}$/).allow(null),
  quietHoursEnd: Joi.string().pattern(/^\d{2}:\d{2}$/).allow(null),
  timezone: Joi.string().max(50),
}).min(1);

module.exports = {
  paginationSchema,
  updatePreferencesSchema,
};
