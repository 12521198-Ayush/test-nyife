'use strict';

const {
  createLogger,
  NotFoundError,
  ValidationError,
} = require('../../../../shared');
const db = require('../models');

const logger = createLogger('admin-service:email-template');

const { EmailTemplate } = db;

/**
 * List all email templates.
 */
async function list() {
  const templates = await EmailTemplate.findAll({
    order: [['name', 'ASC']],
  });
  return templates;
}

/**
 * Get email template by ID.
 */
async function getById(id) {
  const template = await EmailTemplate.findByPk(id);
  if (!template) {
    throw new NotFoundError('Email template not found');
  }
  return template;
}

/**
 * Update an email template.
 */
async function update(id, data) {
  const template = await EmailTemplate.findByPk(id);
  if (!template) {
    throw new NotFoundError('Email template not found');
  }

  if (data.subject !== undefined) template.subject = data.subject;
  if (data.htmlContent !== undefined) template.htmlContent = data.htmlContent;
  if (data.textContent !== undefined) template.textContent = data.textContent;
  if (data.variables !== undefined) template.variables = data.variables;
  if (data.isActive !== undefined) template.isActive = data.isActive;

  await template.save();

  logger.info('Email template updated', { id, name: template.name });

  return template;
}

/**
 * Send a test email using the template.
 * Publishes a notification dispatch event to Kafka.
 */
async function testSend(templateId, testEmail, variables = {}) {
  const template = await EmailTemplate.findByPk(templateId);
  if (!template) {
    throw new NotFoundError('Email template not found');
  }

  if (!testEmail) {
    throw new ValidationError('Test email address is required');
  }

  // Simple Handlebars-like replacement
  let html = template.htmlContent;
  let text = template.textContent || '';
  let subject = template.subject;

  // Provide default values for template variables
  const defaultVars = {};
  for (const v of template.variables) {
    defaultVars[v] = variables[v] || `{{${v}}}`;
  }
  const mergedVars = { ...defaultVars, ...variables };

  for (const [key, value] of Object.entries(mergedVars)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    html = html.replace(regex, value);
    text = text.replace(regex, value);
    subject = subject.replace(regex, value);
  }

  // Publish to Kafka for notification-service to pick up
  const { publishEvent } = require('../kafka/producer');
  await publishEvent('email.dispatch', testEmail, {
    to: testEmail,
    subject,
    html,
    text,
    isTest: true,
  });

  logger.info('Test email dispatched', { templateId, testEmail });

  return { message: 'Test email dispatched', to: testEmail };
}

module.exports = {
  list,
  getById,
  update,
  testSend,
};
