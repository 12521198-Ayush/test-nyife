'use strict';

const Joi = require('joi');

const updateProfileSchema = Joi.object({
  displayName: Joi.string().max(100).trim().allow('', null),
  firstName: Joi.string().max(100).trim().allow('', null),
  lastName: Joi.string().max(100).trim().allow('', null),
  phone: Joi.string().max(20).pattern(/^\+?[0-9\s\-()]+$/).allow('', null),
  language: Joi.string().max(10).trim(),
  theme: Joi.string().valid('light', 'dark', 'system'),
  timezone: Joi.string().max(50).trim().allow('', null),
}).min(1);

const updateSettingsSchema = Joi.object({
  notificationPreferences: Joi.object({
    emailNotifications: Joi.boolean(),
    pushNotifications: Joi.boolean(),
    campaignAlerts: Joi.boolean(),
    billingAlerts: Joi.boolean(),
    securityAlerts: Joi.boolean(),
    marketingEmails: Joi.boolean(),
    weeklyReport: Joi.boolean(),
  }).min(1),
}).min(1);

const createApiTokenSchema = Joi.object({
  name: Joi.string().max(100).trim().required(),
  scopes: Joi.array().items(
    Joi.string().valid(
      'contacts:read', 'contacts:write',
      'groups:read', 'groups:write',
      'templates:read', 'templates:write',
      'campaigns:read', 'campaigns:write',
      'messages:read', 'messages:write',
      'analytics:read',
      'settings:read', 'settings:write',
    ),
  ).min(1).required(),
  expiresAt: Joi.date().iso().greater('now').allow(null),
});

module.exports = {
  updateProfileSchema,
  updateSettingsSchema,
  createApiTokenSchema,
};
