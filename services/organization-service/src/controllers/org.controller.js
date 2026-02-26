'use strict';

const { createLogger, success, created } = require('../../../../shared');
const orgService = require('../services/org.service');
const db = require('../models');

const logger = createLogger('organization-service:org-controller');

/**
 * POST / — Create a new organization.
 */
async function create(req, res, next) {
  try {
    const org = await orgService.createOrganization(db, req.user.id, req.body);
    return created(res, org, 'Organization created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET / — List organizations the current user belongs to.
 */
async function list(req, res, next) {
  try {
    const orgs = await orgService.listOrganizations(db, req.user.id);
    return success(res, orgs, 'Organizations retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — Get a single organization.
 */
async function get(req, res, next) {
  try {
    const org = await orgService.getOrganization(db, req.params.id);
    return success(res, org, 'Organization retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id — Update an organization.
 */
async function update(req, res, next) {
  try {
    const org = await orgService.updateOrganization(db, req.params.id, req.user.id, req.body);
    return success(res, org, 'Organization updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id — Soft-delete an organization.
 */
async function remove(req, res, next) {
  try {
    const result = await orgService.deleteOrganization(db, req.params.id, req.user.id);
    return success(res, result, 'Organization deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/members — Add a member.
 */
async function addMember(req, res, next) {
  try {
    const member = await orgService.addMember(db, req.params.id, req.user.id, req.body);
    return created(res, member, 'Member added');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id/members — List members.
 */
async function listMembers(req, res, next) {
  try {
    const members = await orgService.listMembers(db, req.params.id);
    return success(res, members, 'Members retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/members/:memberId — Update a member's role.
 */
async function updateMemberRole(req, res, next) {
  try {
    const member = await orgService.updateMemberRole(db, req.params.id, req.params.memberId, req.body);
    return success(res, member, 'Member role updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id/members/:memberId — Remove a member.
 */
async function removeMember(req, res, next) {
  try {
    const result = await orgService.removeMember(db, req.params.id, req.params.memberId, req.user.id);
    return success(res, result, 'Member removed');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  create,
  list,
  get,
  update,
  remove,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
};
