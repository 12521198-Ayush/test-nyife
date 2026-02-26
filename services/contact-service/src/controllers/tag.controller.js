'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const tagService = require('../services/tag.service');

const logger = createLogger('contact-service:tag-controller');

/**
 * POST /tags — Create a tag.
 */
async function createTag(req, res, next) {
  try {
    const { organizationId } = req.user;
    const tag = await tagService.createTag(req.body, organizationId);
    logger.info('Tag created', { tagId: tag.id });
    return created(res, tag, 'Tag created successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /tags — List tags.
 */
async function listTags(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await tagService.listTags(organizationId, req.query);
    return paginated(res, result.tags, result.total, result.page, result.limit);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /tags/:id — Update a tag.
 */
async function updateTag(req, res, next) {
  try {
    const { organizationId } = req.user;
    const tag = await tagService.updateTag(req.params.id, organizationId, req.body);
    logger.info('Tag updated', { tagId: req.params.id });
    return success(res, tag, 'Tag updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /tags/:id — Delete a tag.
 */
async function deleteTag(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await tagService.deleteTag(req.params.id, organizationId);
    logger.info('Tag deleted', { tagId: req.params.id });
    return success(res, result, 'Tag deleted successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTag,
  listTags,
  updateTag,
  deleteTag,
};
