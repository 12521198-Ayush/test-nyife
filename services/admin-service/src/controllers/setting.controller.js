'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse } = require('../../../../shared');
const settingService = require('../services/setting.service');

const logger = createLogger('admin-service:setting-controller');

/**
 * GET /settings/public — NO auth required
 */
async function getPublicSettings(req, res, next) {
  try {
    const settings = await settingService.getPublicSettings();
    successResponse(res, settings);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /settings
 */
async function getAllSettings(req, res, next) {
  try {
    const settings = await settingService.getAll();
    successResponse(res, settings);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /settings/:category
 */
async function getSettingsByCategory(req, res, next) {
  try {
    const settings = await settingService.getByCategory(req.params.category);
    successResponse(res, settings);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /settings/:category
 */
async function updateSettings(req, res, next) {
  try {
    const result = await settingService.updateCategory(
      req.params.category,
      req.body.settings,
      req.admin.id,
      req,
    );
    successResponse(res, result, 'Settings updated');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicSettings,
  getAllSettings,
  getSettingsByCategory,
  updateSettings,
};
