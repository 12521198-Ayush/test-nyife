'use strict';

const axios = require('axios');
const { createLogger } = require('../../../../shared');

const logger = createLogger('whatsapp-service:meta-service');

const META_GRAPH_URL = process.env.META_GRAPH_URL || 'https://graph.facebook.com';
const META_API_VERSION = process.env.META_API_VERSION || 'v18.0';
const META_APP_ID = process.env.META_APP_ID || '';
const META_APP_SECRET = process.env.META_APP_SECRET || '';

/**
 * Build the Meta Graph API base URL.
 */
function baseUrl() {
  return `${META_GRAPH_URL}/${META_API_VERSION}`;
}

/**
 * Build axios config with Bearer token.
 */
function authConfig(accessToken) {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };
}

/**
 * Exchange Embedded Signup authorization code for an access token.
 */
async function exchangeCodeForToken(code) {
  logger.info('Exchanging auth code for access token');
  const url = `${baseUrl()}/oauth/access_token`;
  const { data } = await axios.get(url, {
    params: {
      client_id: META_APP_ID,
      client_secret: META_APP_SECRET,
      code,
    },
  });
  return data; // { access_token, token_type }
}

/**
 * Get WABA details from Meta.
 */
async function getWABADetails(wabaId, accessToken) {
  logger.info('Fetching WABA details', { wabaId });
  const url = `${baseUrl()}/${wabaId}`;
  const { data } = await axios.get(url, {
    ...authConfig(accessToken),
    params: {
      fields: 'id,name,timezone_id,message_template_namespace',
    },
  });
  return data;
}

/**
 * Get phone number details from Meta.
 */
async function getPhoneNumberDetails(phoneNumberId, accessToken) {
  logger.info('Fetching phone number details', { phoneNumberId });
  const url = `${baseUrl()}/${phoneNumberId}`;
  const { data } = await axios.get(url, {
    ...authConfig(accessToken),
    params: {
      fields: 'display_phone_number,verified_name,quality_rating,code_verification_status,platform_type',
    },
  });
  return data;
}

/**
 * Subscribe app to WABA webhooks.
 */
async function subscribeApp(wabaId, accessToken) {
  logger.info('Subscribing app to WABA webhooks', { wabaId });
  const url = `${baseUrl()}/${wabaId}/subscribed_apps`;
  const { data } = await axios.post(url, null, authConfig(accessToken));
  return data;
}

/**
 * Get business profile for a phone number.
 */
async function getBusinessProfile(phoneNumberId, accessToken) {
  logger.info('Fetching business profile', { phoneNumberId });
  const url = `${baseUrl()}/${phoneNumberId}/whatsapp_business_profile`;
  const { data } = await axios.get(url, {
    ...authConfig(accessToken),
    params: {
      fields: 'about,address,description,email,profile_picture_url,websites,vertical',
    },
  });
  return data?.data?.[0] || {};
}

/**
 * Update business profile for a phone number.
 */
async function updateBusinessProfile(phoneNumberId, accessToken, profileData) {
  logger.info('Updating business profile', { phoneNumberId });
  const url = `${baseUrl()}/${phoneNumberId}/whatsapp_business_profile`;
  const { data } = await axios.post(url, {
    messaging_product: 'whatsapp',
    ...profileData,
  }, authConfig(accessToken));
  return data;
}

/**
 * Upload media (e.g. profile picture).
 */
async function uploadMedia(phoneNumberId, accessToken, file) {
  logger.info('Uploading media', { phoneNumberId });
  const FormData = require('form-data');
  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('file', file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
  });
  formData.append('type', file.mimetype);

  const url = `${baseUrl()}/${phoneNumberId}/media`;
  const { data } = await axios.post(url, formData, {
    headers: {
      ...authConfig(accessToken).headers,
      ...formData.getHeaders(),
    },
  });
  return data;
}

/**
 * Validate credentials by calling Meta API.
 */
async function validateCredentials(phoneNumberId, businessId, accessToken) {
  logger.info('Validating Meta API credentials', { phoneNumberId });
  const url = `${baseUrl()}/${phoneNumberId}`;
  const { data } = await axios.get(url, {
    ...authConfig(accessToken),
    params: { fields: 'id' },
  });
  return data;
}

module.exports = {
  exchangeCodeForToken,
  getWABADetails,
  getPhoneNumberDetails,
  subscribeApp,
  getBusinessProfile,
  updateBusinessProfile,
  uploadMedia,
  validateCredentials,
};
