'use strict';

const { v4: uuidv4 } = require('uuid');
const { createLogger, created, encrypt } = require('../../../../shared');
const metaService = require('../services/meta.service');
const db = require('../models');
const { publishAccountConnected } = require('../kafka/producers');

const logger = createLogger('whatsapp-service:signup-controller');

const { WhatsAppAccount, BusinessProfile } = db;

/**
 * POST /signup/complete — Complete Embedded Signup flow.
 *
 * 1. Receive { code, wabaId, phoneNumberId } from frontend
 * 2. Exchange code for access token via Meta
 * 3. Fetch WABA details
 * 4. Fetch phone number details
 * 5. Subscribe app to WABA webhooks
 * 6. Encrypt and store access token
 * 7. Create WhatsAppAccount + BusinessProfile records
 * 8. Publish whatsapp.account.connected to Kafka
 */
async function completeSignup(req, res, next) {
  try {
    const { code, wabaId, phoneNumberId } = req.body;
    const { id: userId, organizationId } = req.user;

    logger.info('Starting Embedded Signup completion', { wabaId, phoneNumberId, userId });

    // 1. Exchange authorization code for access token
    const tokenData = await metaService.exchangeCodeForToken(code);
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      logger.error('Failed to obtain access token from Meta');
      throw new Error('Failed to obtain access token from Meta');
    }

    logger.info('Access token obtained successfully');

    // 2. Get WABA details
    const wabaDetails = await metaService.getWABADetails(wabaId, accessToken);
    logger.info('WABA details fetched', { wabaName: wabaDetails.name });

    // 3. Get phone number details
    const phoneDetails = await metaService.getPhoneNumberDetails(phoneNumberId, accessToken);
    logger.info('Phone number details fetched', { displayPhone: phoneDetails.display_phone_number });

    // 4. Subscribe app to WABA webhooks
    await metaService.subscribeApp(wabaId, accessToken);
    logger.info('App subscribed to WABA webhooks', { wabaId });

    // 5. Create WhatsAppAccount record with encrypted token
    const account = await WhatsAppAccount.create({
      id: uuidv4(),
      userId,
      organizationId,
      wabaId,
      phoneNumberId,
      phoneNumber: phoneDetails.display_phone_number || null,
      displayName: phoneDetails.verified_name || wabaDetails.name || null,
      accessToken: encrypt(accessToken),
      webhookVerifyToken: uuidv4(),
      qualityRating: phoneDetails.quality_rating || null,
      status: 'active',
      apiVersion: process.env.META_API_VERSION || 'v18.0',
    });

    // 6. Create BusinessProfile record
    const businessProfile = await BusinessProfile.create({
      id: uuidv4(),
      accountId: account.id,
    });

    // 7. Publish account connected event
    await publishAccountConnected(organizationId, {
      accountId: account.id,
      organizationId,
      userId,
      wabaId,
      phoneNumberId,
      phoneNumber: phoneDetails.display_phone_number,
      displayName: phoneDetails.verified_name || wabaDetails.name,
    });

    logger.info('Embedded Signup completed successfully', {
      accountId: account.id,
      wabaId,
      phoneNumberId,
    });

    // Return sanitized response
    const result = account.toJSON();
    delete result.accessToken;
    delete result.access_token;
    delete result.appSecret;
    delete result.app_secret;
    result.businessProfile = businessProfile.toJSON();

    return created(res, result, 'WhatsApp account connected successfully via Embedded Signup');
  } catch (err) {
    logger.error('Embedded Signup completion failed', { error: err.message });
    return next(err);
  }
}

module.exports = { completeSignup };
