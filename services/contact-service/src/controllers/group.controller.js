'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const groupService = require('../services/group.service');

const logger = createLogger('contact-service:group-controller');

/**
 * POST /groups — Create a group.
 */
async function createGroup(req, res, next) {
  try {
    const { organizationId } = req.user;
    const group = await groupService.createGroup(req.body, organizationId);
    logger.info('Group created', { groupId: group.id });
    return created(res, group, 'Group created successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /groups — List groups.
 */
async function listGroups(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await groupService.listGroups(organizationId, req.query);
    return paginated(res, result.groups, result.total, result.page, result.limit);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /groups/:id — Get a single group with members.
 */
async function getGroup(req, res, next) {
  try {
    const { organizationId } = req.user;
    const group = await groupService.getGroupById(req.params.id, organizationId);
    return success(res, group);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /groups/:id — Update a group.
 */
async function updateGroup(req, res, next) {
  try {
    const { organizationId } = req.user;
    const group = await groupService.updateGroup(req.params.id, organizationId, req.body);
    logger.info('Group updated', { groupId: req.params.id });
    return success(res, group, 'Group updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /groups/:id — Delete a group.
 */
async function deleteGroup(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await groupService.deleteGroup(req.params.id, organizationId);
    logger.info('Group deleted', { groupId: req.params.id });
    return success(res, result, 'Group deleted successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /groups/:id/members — Add members to a group.
 */
async function addMembers(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await groupService.addMembers(req.params.id, organizationId, req.body.contactIds);
    logger.info('Members added to group', { groupId: req.params.id, addedCount: result.addedCount });
    return success(res, result, 'Members added to group successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /groups/:id/members/:contactId — Remove a member from a group.
 */
async function removeMember(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await groupService.removeMember(req.params.id, organizationId, req.params.contactId);
    logger.info('Member removed from group', { groupId: req.params.id, contactId: req.params.contactId });
    return success(res, result, 'Member removed from group successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createGroup,
  listGroups,
  getGroup,
  updateGroup,
  deleteGroup,
  addMembers,
  removeMember,
};
