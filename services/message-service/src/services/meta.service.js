'use strict';

const axios = require('axios');
const { createLogger } = require('../../../../shared');

const logger = createLogger('message-service:meta-service');

const META_GRAPH_URL = process.env.META_GRAPH_URL || 'https://graph.facebook.com';
const META_API_VERSION = process.env.META_API_VERSION || 'v18.0';
const WHATSAPP_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || 'http://localhost:3008';

/**
 * Send a message via the Meta WhatsApp Cloud API.
 * POST /{version}/{phoneNumberId}/messages
 *
 * @param {string} phoneNumberId
 * @param {string} accessToken
 * @param {Object} payload - Fully formed Meta API message payload
 * @returns {Object} Meta API response data
 */
async function sendMessage(phoneNumberId, accessToken, payload) {
  const url = `${META_GRAPH_URL}/${META_API_VERSION}/${phoneNumberId}/messages`;

  logger.info('Sending message via Meta API', {
    phoneNumberId,
    to: payload.to,
    type: payload.type,
  });

  try {
    const { data } = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    logger.info('Meta API response received', {
      phoneNumberId,
      waMessageId: data?.messages?.[0]?.id,
    });

    return data;
  } catch (err) {
    const metaError = err.response?.data?.error;
    logger.error('Meta API send failed', {
      phoneNumberId,
      status: err.response?.status,
      metaError,
    });
    throw err;
  }
}

/**
 * Get WhatsApp account details (phone number ID, access token) from the whatsapp-service.
 *
 * @param {string} whatsappAccountId
 * @returns {Object} { phoneNumberId, accessToken, wabaId, displayPhoneNumber }
 */
async function getWhatsAppAccount(whatsappAccountId) {
  const url = `${WHATSAPP_SERVICE_URL}/api/v1/whatsapp-accounts/${whatsappAccountId}/credentials`;

  logger.info('Fetching WhatsApp account credentials', { whatsappAccountId });

  try {
    const { data } = await axios.get(url, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000,
    });

    return data.data;
  } catch (err) {
    logger.error('Failed to fetch WhatsApp account', {
      whatsappAccountId,
      status: err.response?.status,
      error: err.response?.data || err.message,
    });
    throw err;
  }
}

/**
 * Upload media to Meta WhatsApp Cloud API.
 * POST /{version}/{phoneNumberId}/media
 *
 * @param {string} phoneNumberId
 * @param {string} accessToken
 * @param {Object} file - multer file { buffer, mimetype, originalname }
 * @returns {Object} { id } — the media ID from Meta
 */
async function uploadMedia(phoneNumberId, accessToken, file) {
  const url = `${META_GRAPH_URL}/${META_API_VERSION}/${phoneNumberId}/media`;

  const FormData = require('form-data');
  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('file', file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
  });

  logger.info('Uploading media to Meta API', {
    phoneNumberId,
    mimetype: file.mimetype,
    size: file.size,
  });

  try {
    const { data } = await axios.post(url, formData, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...formData.getHeaders(),
      },
      timeout: 60000,
    });

    logger.info('Media uploaded successfully', { mediaId: data.id });
    return data;
  } catch (err) {
    logger.error('Media upload failed', {
      phoneNumberId,
      status: err.response?.status,
      error: err.response?.data?.error || err.message,
    });
    throw err;
  }
}

module.exports = { sendMessage, getWhatsAppAccount, uploadMedia };
