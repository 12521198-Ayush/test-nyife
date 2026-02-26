'use strict';

const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const Handlebars = require('handlebars');
const { Op } = require('sequelize');
const { createLogger } = require('../../../../shared');

const logger = createLogger('notification-service:email');

let transporter = null;

// Template cache
const templateCache = new Map();

/**
 * Get or create Nodemailer transporter.
 */
function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
  });

  logger.info('SMTP transporter created', {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
  });

  return transporter;
}

/**
 * Compile Handlebars template from templates directory.
 */
function compileTemplate(templateName, data) {
  // Register the base layout as a partial
  if (!Handlebars.partials.base) {
    const basePath = path.join(__dirname, '..', 'templates', 'email', 'base.hbs');
    if (fs.existsSync(basePath)) {
      const baseSource = fs.readFileSync(basePath, 'utf8');
      Handlebars.registerPartial('base', baseSource);
    }
  }

  let template = templateCache.get(templateName);

  if (!template) {
    const templatePath = path.join(__dirname, '..', 'templates', 'email', `${templateName}.hbs`);

    if (!fs.existsSync(templatePath)) {
      logger.error('Email template not found', { templateName, templatePath });
      throw new Error(`Email template "${templateName}" not found`);
    }

    const source = fs.readFileSync(templatePath, 'utf8');
    template = Handlebars.compile(source);
    templateCache.set(templateName, template);
  }

  return template(data);
}

/**
 * Queue an email for sending.
 */
async function queueEmail(to, subject, templateName, templateData = {}, scheduledAt = null) {
  const db = require('../models');
  const { EmailQueue } = db;

  const record = await EmailQueue.create({
    to,
    subject,
    templateName,
    templateData,
    status: 'queued',
    attempts: 0,
    maxAttempts: 3,
    scheduledAt: scheduledAt || new Date(),
  });

  logger.info('Email queued', { emailQueueId: record.id, to, templateName });

  return record;
}

/**
 * Process the email queue — find queued emails ready to send and deliver them.
 */
async function processQueue() {
  const db = require('../models');
  const { EmailQueue, EmailLog } = db;

  const now = new Date();

  const pendingEmails = await EmailQueue.findAll({
    where: {
      status: { [Op.in]: ['queued', 'failed'] },
      scheduledAt: { [Op.lte]: now },
      attempts: { [Op.lt]: db.sequelize.col('max_attempts') },
    },
    limit: 20,
    order: [['scheduledAt', 'ASC']],
  });

  if (pendingEmails.length === 0) return;

  logger.info('Processing email queue', { count: pendingEmails.length });

  const transport = getTransporter();

  for (const email of pendingEmails) {
    try {
      // Update status to processing
      await email.update({
        status: 'processing',
        attempts: email.attempts + 1,
        lastAttemptAt: new Date(),
      });

      // Compile the template
      const html = compileTemplate(email.templateName, {
        ...email.templateData,
        appUrl: process.env.APP_URL || 'http://localhost:3000',
        currentYear: new Date().getUTCFullYear(),
      });

      // Send via Nodemailer
      const info = await transport.sendMail({
        from: `"${process.env.EMAIL_FROM_NAME || 'Nyife'}" <${process.env.EMAIL_FROM_ADDRESS || 'noreply@nyife.com'}>`,
        to: email.to,
        subject: email.subject,
        html,
      });

      // Mark as sent
      await email.update({
        status: 'sent',
        sentAt: new Date(),
      });

      // Create success log
      await EmailLog.create({
        emailQueueId: email.id,
        to: email.to,
        subject: email.subject,
        templateName: email.templateName,
        status: 'sent',
        provider: 'smtp',
        messageId: info.messageId || null,
      });

      logger.info('Email sent successfully', {
        emailQueueId: email.id,
        to: email.to,
        messageId: info.messageId,
      });
    } catch (err) {
      logger.error('Failed to send email', {
        emailQueueId: email.id,
        to: email.to,
        error: err.message,
        attempts: email.attempts,
      });

      // Determine if max attempts reached
      const newStatus = email.attempts >= email.maxAttempts ? 'failed' : 'queued';

      await email.update({
        status: newStatus,
        errorMessage: err.message,
      });

      // Create failure log
      await EmailLog.create({
        emailQueueId: email.id,
        to: email.to,
        subject: email.subject,
        templateName: email.templateName,
        status: 'failed',
        provider: 'smtp',
        errorMessage: err.message,
      });
    }
  }
}

module.exports = {
  getTransporter,
  compileTemplate,
  queueEmail,
  processQueue,
};
