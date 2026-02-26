'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse, created: createdResponse, paginated: paginatedResponse } = require('../../../../shared');
const translationService = require('../services/translation.service');

const logger = createLogger('admin-service:translation-controller');

/**
 * GET /translations/keys
 */
async function listKeys(req, res, next) {
  try {
    const { page = 1, limit = 50, namespace, search } = req.query;
    const result = await translationService.listKeys({
      page: Number(page),
      limit: Number(limit),
      namespace,
      search,
    });
    paginatedResponse(res, result.data, result.total, page, limit);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /translations/keys
 */
async function createKey(req, res, next) {
  try {
    const key = await translationService.createKey(req.body);
    createdResponse(res, key, 'Translation key created');
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /translations/keys/:id
 */
async function updateKey(req, res, next) {
  try {
    const key = await translationService.updateKey(req.params.id, req.body);
    successResponse(res, key, 'Translation key updated');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /translations/keys/:id
 */
async function deleteKey(req, res, next) {
  try {
    await translationService.deleteKey(req.params.id);
    successResponse(res, null, 'Translation key deleted');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /translations/:locale
 */
async function getByLocale(req, res, next) {
  try {
    const translations = await translationService.getByLocale(req.params.locale);
    successResponse(res, translations);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /translations/:locale
 */
async function updateByLocale(req, res, next) {
  try {
    const result = await translationService.updateByLocale(
      req.params.locale,
      req.body.translations,
    );
    successResponse(res, result, 'Translations updated');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /translations/export
 */
async function exportAll(req, res, next) {
  try {
    const data = await translationService.exportAll();
    successResponse(res, data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listKeys,
  createKey,
  updateKey,
  deleteKey,
  getByLocale,
  updateByLocale,
  exportAll,
};
