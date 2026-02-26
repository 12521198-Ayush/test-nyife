'use strict';

const Joi = require('joi');

// ─── Organization ──────────────────────────────────────────────────────────

const createOrgSchema = Joi.object({
  name: Joi.string().max(200).trim().required(),
  slug: Joi.string().max(200).trim().lowercase()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .required()
    .messages({ 'string.pattern.base': 'Slug must be lowercase alphanumeric with hyphens only' }),
  description: Joi.string().max(1000).trim().allow('', null),
  logoUrl: Joi.string().uri().max(500).allow('', null),
  settings: Joi.object().allow(null),
});

const updateOrgSchema = Joi.object({
  name: Joi.string().max(200).trim(),
  description: Joi.string().max(1000).trim().allow('', null),
  logoUrl: Joi.string().uri().max(500).allow('', null),
  settings: Joi.object(),
}).min(1);

// ─── Members ───────────────────────────────────────────────────────────────

const addMemberSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  roleId: Joi.string().uuid().required(),
});

const updateMemberRoleSchema = Joi.object({
  roleId: Joi.string().uuid().required(),
});

// ─── Roles ─────────────────────────────────────────────────────────────────

const createRoleSchema = Joi.object({
  name: Joi.string().max(100).trim().required(),
  description: Joi.string().max(500).trim().allow('', null),
  permissions: Joi.object().pattern(
    Joi.string(),
    Joi.array().items(Joi.string()),
  ).required(),
});

const updateRoleSchema = Joi.object({
  name: Joi.string().max(100).trim(),
  description: Joi.string().max(500).trim().allow('', null),
  permissions: Joi.object().pattern(
    Joi.string(),
    Joi.array().items(Joi.string()),
  ),
}).min(1);

// ─── Permission check ──────────────────────────────────────────────────────

const checkPermissionQuerySchema = Joi.object({
  userId: Joi.string().uuid().required(),
  orgId: Joi.string().uuid().required(),
  resource: Joi.string().required(),
  action: Joi.string().required(),
});

module.exports = {
  createOrgSchema,
  updateOrgSchema,
  addMemberSchema,
  updateMemberRoleSchema,
  createRoleSchema,
  updateRoleSchema,
  checkPermissionQuerySchema,
};
