'use strict';

const { createLogger } = require('../../../../shared');
const emailService = require('../services/email.service');

const logger = createLogger('notification-service:email-processor');

let intervalId = null;

/**
 * Start the email processing job.
 * Runs every 10 seconds to process queued emails.
 */
function startEmailProcessor() {
  if (intervalId) {
    logger.warn('Email processor already running');
    return;
  }

  logger.info('Email processor started (interval: 10000ms)');

  intervalId = setInterval(async () => {
    try {
      await emailService.processQueue();
    } catch (err) {
      logger.error('Email processor error', { error: err.message, stack: err.stack });
    }
  }, 10000);
}

/**
 * Stop the email processing job.
 */
function stopEmailProcessor() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    logger.info('Email processor stopped');
  }
}

module.exports = { startEmailProcessor, stopEmailProcessor };
