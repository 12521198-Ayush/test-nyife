'use strict';

const { createLogger, success, created, paginated, error: errorResponse } = require('../../../../shared');
const templateService = require('../services/template.service');

const logger = createLogger('template-service:controller');

/**
 * GET / — list templates with filters
 */
async function list(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit, status, category, search, whatsappAccountId } = req.query;

    const result = await templateService.list({
      organizationId,
      page,
      limit,
      status,
      category,
      search,
      whatsappAccountId,
    });

    return paginated(res, result.rows, result.count, page, limit, 'Templates retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST / — create template
 */
async function create(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;
    const template = await templateService.create({
      ...req.body,
      userId,
      organizationId,
    });

    return created(res, template, 'Template created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — get template by id
 */
async function getById(req, res, next) {
  try {
    const { organizationId } = req.user;
    const template = await templateService.getById(req.params.id, organizationId);
    return success(res, template, 'Template retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id — update template
 */
async function update(req, res, next) {
  try {
    const { organizationId } = req.user;
    const template = await templateService.update(req.params.id, organizationId, req.body);
    return success(res, template, 'Template updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id — soft delete template
 */
async function remove(req, res, next) {
  try {
    const { organizationId } = req.user;
    await templateService.remove(req.params.id, organizationId);
    return success(res, null, 'Template deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/submit — submit template to Meta
 */
async function submitToMeta(req, res, next) {
  try {
    const { organizationId } = req.user;
    const template = await templateService.submitToMeta(req.params.id, organizationId);
    return success(res, template, 'Template submitted to Meta');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /sync — sync all templates from Meta
 */
async function syncFromMeta(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { whatsappAccountId } = req.body;
    const result = await templateService.syncFromMeta(organizationId, whatsappAccountId);
    return success(res, result, 'Templates synced from Meta');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/duplicate — duplicate template
 */
async function duplicate(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;
    const template = await templateService.duplicate(req.params.id, organizationId, userId);
    return created(res, template, 'Template duplicated');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /upload-media — upload media for template header
 */
async function uploadMedia(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { whatsappAccountId } = req.body;

    if (!req.file) {
      return errorResponse(res, 400, 'No file uploaded', 'VALIDATION_ERROR');
    }

    const result = await templateService.uploadMedia(organizationId, whatsappAccountId, req.file);
    return success(res, result, 'Media uploaded');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  create,
  getById,
  update,
  remove,
  submitToMeta,
  syncFromMeta,
  duplicate,
  uploadMedia,
};
