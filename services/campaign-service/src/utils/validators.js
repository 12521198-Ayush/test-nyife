'use strict';

const Joi = require('joi');

// ─── Campaign validators ────────────────────────────────────────────────────

const createCampaignBody = Joi.object({
  name: Joi.string().max(255).required(),
  whatsappAccountId: Joi.string().uuid().optional(),
  templateId: Joi.string().uuid().optional(),
  templateName: Joi.string().max(512).optional(),
  templateLanguage: Joi.string().max(10).optional(),
  variableMapping: Joi.object().optional(),
  recipientSource: Joi.string().valid('all', 'contacts', 'groups', 'tags').default('contacts'),
  recipientFilter: Joi.object({
    contactIds: Joi.array().items(Joi.string().uuid()).optional(),
    groupIds: Joi.array().items(Joi.string().uuid()).optional(),
    tagIds: Joi.array().items(Joi.string().uuid()).optional(),
    tagLogic: Joi.string().valid('and', 'or').default('or'),
  }).optional().allow(null),
  scheduledAt: Joi.date().iso().optional().allow(null),
  throttleRate: Joi.number().integer().min(1).max(100).default(10),
  headerMediaUrl: Joi.string().uri().optional().allow(null),
  headerMediaType: Joi.string().max(50).optional().allow(null),
});

const updateCampaignBody = Joi.object({
  name: Joi.string().max(255).optional(),
  whatsappAccountId: Joi.string().uuid().optional(),
  templateId: Joi.string().uuid().optional(),
  templateName: Joi.string().max(512).optional(),
  templateLanguage: Joi.string().max(10).optional(),
  variableMapping: Joi.object().optional(),
  recipientSource: Joi.string().valid('all', 'contacts', 'groups', 'tags').optional(),
  recipientFilter: Joi.object({
    contactIds: Joi.array().items(Joi.string().uuid()).optional(),
    groupIds: Joi.array().items(Joi.string().uuid()).optional(),
    tagIds: Joi.array().items(Joi.string().uuid()).optional(),
    tagLogic: Joi.string().valid('and', 'or').default('or'),
  }).optional().allow(null),
  scheduledAt: Joi.date().iso().optional().allow(null),
  throttleRate: Joi.number().integer().min(1).max(100).optional(),
  headerMediaUrl: Joi.string().uri().optional().allow(null),
  headerMediaType: Joi.string().max(50).optional().allow(null),
});

const campaignIdParam = Joi.object({
  id: Joi.string().uuid().required(),
});

const recipientIdParam = Joi.object({
  id: Joi.string().uuid().required(),
  recipientId: Joi.string().uuid().required(),
});

const listCampaignsQuery = Joi.object({
  status: Joi.string().valid('draft', 'scheduled', 'queued', 'processing', 'paused', 'completed', 'cancelled', 'failed').optional(),
  search: Joi.string().max(255).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const listRecipientsQuery = Joi.object({
  status: Joi.string().valid('queued', 'sent', 'delivered', 'read', 'failed').optional(),
  search: Joi.string().max(255).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
});

module.exports = {
  createCampaignBody,
  updateCampaignBody,
  campaignIdParam,
  recipientIdParam,
  listCampaignsQuery,
  listRecipientsQuery,
};
