'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse } = require('../../../../shared');
const emailTemplateService = require('../services/emailTemplate.service');

const logger = createLogger('admin-service:email-template-controller');

/**
 * GET /email-templates
 */
async function listTemplates(req, res, next) {
  try {
    const templates = await emailTemplateService.list();
    successResponse(res, templates);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /email-templates/:id
 */
async function getTemplate(req, res, next) {
  try {
    const template = await emailTemplateService.getById(req.params.id);
    successResponse(res, template);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /email-templates/:id
 */
async function updateTemplate(req, res, next) {
  try {
    const template = await emailTemplateService.update(req.params.id, req.body);
    successResponse(res, template, 'Email template updated');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /email-templates/:id/test
 */
async function testTemplate(req, res, next) {
  try {
    const result = await emailTemplateService.testSend(
      req.params.id,
      req.body.email,
      req.body.variables,
    );
    successResponse(res, result, 'Test email sent');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listTemplates,
  getTemplate,
  updateTemplate,
  testTemplate,
};
