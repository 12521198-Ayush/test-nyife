'use strict';

const Joi = require('joi');

// ─── Contact ────────────────────────────────────────────────────────────────
const createContactSchema = Joi.object({
  firstName: Joi.string().required().max(100).label('First Name'),
  lastName: Joi.string().allow('', null).max(100).label('Last Name'),
  phoneNumber: Joi.string().required().max(20).label('Phone Number'),
  email: Joi.string().email().allow('', null).label('Email'),
  customFields: Joi.object().default({}).label('Custom Fields'),
  assignedUserId: Joi.string().uuid().allow(null).label('Assigned User ID'),
});

const updateContactSchema = Joi.object({
  firstName: Joi.string().max(100).label('First Name'),
  lastName: Joi.string().allow('', null).max(100).label('Last Name'),
  phoneNumber: Joi.string().max(20).label('Phone Number'),
  email: Joi.string().email().allow('', null).label('Email'),
  customFields: Joi.object().label('Custom Fields'),
  assignedUserId: Joi.string().uuid().allow(null).label('Assigned User ID'),
}).min(1);

const assignContactSchema = Joi.object({
  assignedUserId: Joi.string().uuid().allow(null).required().label('Assigned User ID'),
});

const bulkTagSchema = Joi.object({
  tagIds: Joi.array().items(Joi.string().uuid()).min(1).required().label('Tag IDs'),
});

const listContactsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().allow('').max(255),
  tagId: Joi.string().uuid(),
  assignedUserId: Joi.string().uuid(),
  sortBy: Joi.string().valid('firstName', 'lastName', 'phoneNumber', 'createdAt').default('createdAt'),
  sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
});

// ─── Tag ────────────────────────────────────────────────────────────────────
const createTagSchema = Joi.object({
  name: Joi.string().required().max(100).label('Tag Name'),
  color: Joi.string().max(10).default('#3B82F6').label('Color'),
});

const updateTagSchema = Joi.object({
  name: Joi.string().max(100).label('Tag Name'),
  color: Joi.string().max(10).label('Color'),
}).min(1);

// ─── Group ──────────────────────────────────────────────────────────────────
const createGroupSchema = Joi.object({
  name: Joi.string().required().max(255).label('Group Name'),
  description: Joi.string().allow('', null).max(1000).label('Description'),
});

const updateGroupSchema = Joi.object({
  name: Joi.string().max(255).label('Group Name'),
  description: Joi.string().allow('', null).max(1000).label('Description'),
}).min(1);

const addMembersSchema = Joi.object({
  contactIds: Joi.array().items(Joi.string().uuid()).min(1).required().label('Contact IDs'),
});

// ─── Param schemas ──────────────────────────────────────────────────────────
const idParamSchema = Joi.object({
  id: Joi.string().uuid().required().label('ID'),
});

const groupMemberParamSchema = Joi.object({
  id: Joi.string().uuid().required().label('Group ID'),
  contactId: Joi.string().uuid().required().label('Contact ID'),
});

// ─── Query schemas ──────────────────────────────────────────────────────────
const paginationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = {
  createContactSchema,
  updateContactSchema,
  assignContactSchema,
  bulkTagSchema,
  listContactsQuerySchema,
  createTagSchema,
  updateTagSchema,
  createGroupSchema,
  updateGroupSchema,
  addMembersSchema,
  idParamSchema,
  groupMemberParamSchema,
  paginationQuerySchema,
};
