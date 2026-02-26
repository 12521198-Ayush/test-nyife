'use strict';

const Joi = require('joi');

const buttonSchema = Joi.object({
  type: Joi.string().valid('QUICK_REPLY', 'URL', 'PHONE_NUMBER', 'COPY_CODE', 'FLOW').required(),
  text: Joi.string().max(25).required(),
  url: Joi.string().uri().when('type', { is: 'URL', then: Joi.required(), otherwise: Joi.optional() }),
  phone_number: Joi.string().when('type', { is: 'PHONE_NUMBER', then: Joi.required(), otherwise: Joi.optional() }),
  example: Joi.alternatives().try(Joi.string(), Joi.array().items(Joi.string())).optional(),
  flow_id: Joi.string().when('type', { is: 'FLOW', then: Joi.optional(), otherwise: Joi.forbidden() }),
  flow_action: Joi.string().when('type', { is: 'FLOW', then: Joi.optional(), otherwise: Joi.forbidden() }),
  code: Joi.string().when('type', { is: 'COPY_CODE', then: Joi.optional(), otherwise: Joi.forbidden() }),
});

const componentSchema = Joi.object({
  type: Joi.string().valid('HEADER', 'BODY', 'FOOTER', 'BUTTONS').required(),
  format: Joi.string().valid('TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT').optional(),
  text: Joi.string().optional(),
  example: Joi.object().optional(),
  buttons: Joi.array().items(buttonSchema).optional(),
});

const createTemplateSchema = Joi.object({
  whatsappAccountId: Joi.string().uuid().required(),
  name: Joi.string().max(512).pattern(/^[a-z0-9_]+$/).required()
    .messages({ 'string.pattern.base': 'Template name must be lowercase alphanumeric with underscores only' }),
  language: Joi.string().max(10).default('en_US'),
  category: Joi.string().valid('MARKETING', 'UTILITY', 'AUTHENTICATION').required(),
  components: Joi.array().items(componentSchema).optional(),
  headerType: Joi.string().valid('TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT').allow(null).optional(),
  headerContent: Joi.string().allow(null, '').optional(),
  bodyText: Joi.string().required(),
  footerText: Joi.string().max(60).allow(null, '').optional(),
  buttons: Joi.array().items(buttonSchema).max(10).allow(null).optional(),
  sampleValues: Joi.object().allow(null).optional(),
});

const updateTemplateSchema = Joi.object({
  name: Joi.string().max(512).pattern(/^[a-z0-9_]+$/).optional()
    .messages({ 'string.pattern.base': 'Template name must be lowercase alphanumeric with underscores only' }),
  language: Joi.string().max(10).optional(),
  category: Joi.string().valid('MARKETING', 'UTILITY', 'AUTHENTICATION').optional(),
  components: Joi.array().items(componentSchema).optional(),
  headerType: Joi.string().valid('TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT').allow(null).optional(),
  headerContent: Joi.string().allow(null, '').optional(),
  bodyText: Joi.string().optional(),
  footerText: Joi.string().max(60).allow(null, '').optional(),
  buttons: Joi.array().items(buttonSchema).max(10).allow(null).optional(),
  sampleValues: Joi.object().allow(null).optional(),
});

const listTemplatesSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid('draft', 'pending', 'approved', 'rejected', 'paused', 'disabled').optional(),
  category: Joi.string().valid('MARKETING', 'UTILITY', 'AUTHENTICATION').optional(),
  search: Joi.string().max(255).optional(),
  whatsappAccountId: Joi.string().uuid().optional(),
});

const submitTemplateSchema = Joi.object({});

const duplicateTemplateSchema = Joi.object({});

module.exports = {
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  submitTemplateSchema,
  duplicateTemplateSchema,
};
