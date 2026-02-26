'use strict';

const Joi = require('joi');

// ─── Automation Rule Schemas ───────────────────────────────────────────────

const triggerConfigSchema = Joi.object({
  keywords: Joi.array().items(Joi.string().trim()).default([]),
  matchType: Joi.string().valid('exact', 'contains', 'regex').default('contains'),
  caseSensitive: Joi.boolean().default(false),
});

const responseConfigSchema = Joi.object({
  type: Joi.string().valid('text', 'template', 'interactive').default('text'),
  content: Joi.string().allow('', null).default(''),
  templateId: Joi.string().uuid().allow(null).default(null),
  templateParams: Joi.array().items(Joi.string()).default([]),
  delay: Joi.number().integer().min(0).default(0),
});

const scheduleSchema = Joi.object({
  timezone: Joi.string().default('UTC'),
  days: Joi.array().items(Joi.number().integer().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  startTime: Joi.string().pattern(/^\d{2}:\d{2}$/).default('00:00'),
  endTime: Joi.string().pattern(/^\d{2}:\d{2}$/).default('23:59'),
});

const createAutomationRuleSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  whatsappAccountId: Joi.string().uuid().required(),
  type: Joi.string().valid('keyword_reply', 'welcome_message', 'away_message', 'fallback').required(),
  triggerConfig: triggerConfigSchema.default(),
  responseConfig: responseConfigSchema.required(),
  isActive: Joi.boolean().default(true),
  priority: Joi.number().integer().min(0).default(0),
  schedule: scheduleSchema.allow(null).default(null),
});

const updateAutomationRuleSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255),
  whatsappAccountId: Joi.string().uuid(),
  type: Joi.string().valid('keyword_reply', 'welcome_message', 'away_message', 'fallback'),
  triggerConfig: triggerConfigSchema,
  responseConfig: responseConfigSchema,
  isActive: Joi.boolean(),
  priority: Joi.number().integer().min(0),
  schedule: scheduleSchema.allow(null),
}).min(1);

const testAutomationSchema = Joi.object({
  messageContent: Joi.string().trim().min(1).required(),
  messageType: Joi.string().valid('text', 'image', 'video', 'audio', 'document').default('text'),
  contactPhone: Joi.string().trim().default('+1234567890'),
  contactName: Joi.string().trim().default('Test Contact'),
});

// ─── Workflow Schemas ──────────────────────────────────────────────────────

const workflowNodeSchema = Joi.object({
  id: Joi.string().required(),
  type: Joi.string().valid('trigger', 'condition', 'action', 'delay', 'branch').required(),
  config: Joi.object().default({}),
  position: Joi.object({
    x: Joi.number().default(0),
    y: Joi.number().default(0),
  }).default({ x: 0, y: 0 }),
  connections: Joi.array().items(Joi.object({
    targetNodeId: Joi.string().required(),
    condition: Joi.string().allow('', null).default(null),
  })).default([]),
});

const createWorkflowSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  description: Joi.string().trim().allow('', null).default(null),
  triggerType: Joi.string().valid('keyword', 'contact_created', 'contact_tagged', 'message_received', 'webhook', 'manual').required(),
  triggerConfig: Joi.object().default({}),
  isActive: Joi.boolean().default(true),
  nodes: Joi.array().items(workflowNodeSchema).default([]),
});

const updateWorkflowSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255),
  description: Joi.string().trim().allow('', null),
  triggerType: Joi.string().valid('keyword', 'contact_created', 'contact_tagged', 'message_received', 'webhook', 'manual'),
  triggerConfig: Joi.object(),
  isActive: Joi.boolean(),
  nodes: Joi.array().items(workflowNodeSchema),
}).min(1);

const executeWorkflowSchema = Joi.object({
  contactId: Joi.string().uuid().required(),
  triggerData: Joi.object().default({}),
});

// ─── Webhook Schemas ───────────────────────────────────────────────────────

const createWebhookSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  url: Joi.string().uri().required(),
  method: Joi.string().valid('GET', 'POST', 'PUT', 'PATCH').default('POST'),
  headers: Joi.object().pattern(Joi.string(), Joi.string()).default({}),
  events: Joi.array().items(Joi.string().trim()).min(1).required(),
  secretKey: Joi.string().trim().allow('', null).default(null),
  isActive: Joi.boolean().default(true),
});

const updateWebhookSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255),
  url: Joi.string().uri(),
  method: Joi.string().valid('GET', 'POST', 'PUT', 'PATCH'),
  headers: Joi.object().pattern(Joi.string(), Joi.string()),
  events: Joi.array().items(Joi.string().trim()).min(1),
  secretKey: Joi.string().trim().allow('', null),
  isActive: Joi.boolean(),
}).min(1);

// ─── Pagination Schema ────────────────────────────────────────────────────

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().allow('', null).default(null),
  type: Joi.string().trim().allow('', null).default(null),
  isActive: Joi.string().valid('true', 'false').allow(null).default(null),
  triggerType: Joi.string().trim().allow('', null).default(null),
});

module.exports = {
  createAutomationRuleSchema,
  updateAutomationRuleSchema,
  testAutomationSchema,
  createWorkflowSchema,
  updateWorkflowSchema,
  executeWorkflowSchema,
  createWebhookSchema,
  updateWebhookSchema,
  paginationSchema,
};
