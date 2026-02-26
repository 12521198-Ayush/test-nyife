'use strict';

const { createLogger, success, NotFoundError } = require('../../../../shared');
const accountService = require('../services/account.service');
const metaService = require('../services/meta.service');
const db = require('../models');

const logger = createLogger('whatsapp-service:profile-controller');

const { BusinessProfile } = db;

/**
 * GET /accounts/:id/profile — Get business profile.
 * Fetches from Meta API and syncs to local DB.
 */
async function getProfile(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { account, accessToken } = await accountService.getDecryptedToken(req.params.id, organizationId);

    // Fetch latest from Meta
    const metaProfile = await metaService.getBusinessProfile(account.phoneNumberId, accessToken);

    // Upsert local profile
    let profile = await BusinessProfile.findOne({ where: { accountId: account.id } });

    if (profile) {
      await profile.update({
        about: metaProfile.about || profile.about,
        address: metaProfile.address || profile.address,
        description: metaProfile.description || profile.description,
        email: metaProfile.email || profile.email,
        profilePictureUrl: metaProfile.profile_picture_url || profile.profilePictureUrl,
        vertical: metaProfile.vertical || profile.vertical,
        websites: metaProfile.websites || profile.websites,
      });
    } else {
      profile = await BusinessProfile.create({
        accountId: account.id,
        about: metaProfile.about || null,
        address: metaProfile.address || null,
        description: metaProfile.description || null,
        email: metaProfile.email || null,
        profilePictureUrl: metaProfile.profile_picture_url || null,
        vertical: metaProfile.vertical || null,
        websites: metaProfile.websites || [],
      });
    }

    return success(res, profile);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /accounts/:id/profile — Update business profile on Meta and locally.
 */
async function updateProfile(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { account, accessToken } = await accountService.getDecryptedToken(req.params.id, organizationId);

    // Update on Meta
    await metaService.updateBusinessProfile(account.phoneNumberId, accessToken, req.body);

    // Update locally
    let profile = await BusinessProfile.findOne({ where: { accountId: account.id } });
    if (profile) {
      await profile.update(req.body);
    } else {
      profile = await BusinessProfile.create({
        accountId: account.id,
        ...req.body,
      });
    }

    logger.info('Business profile updated', { accountId: account.id });
    return success(res, profile, 'Business profile updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /accounts/:id/profile/photo — Upload profile picture.
 */
async function uploadProfilePhoto(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { account, accessToken } = await accountService.getDecryptedToken(req.params.id, organizationId);

    if (!req.file) {
      throw new NotFoundError('No file uploaded');
    }

    // Upload to Meta
    const mediaResult = await metaService.uploadMedia(account.phoneNumberId, accessToken, req.file);

    // Update profile picture URL in Meta business profile
    if (mediaResult?.id) {
      await metaService.updateBusinessProfile(account.phoneNumberId, accessToken, {
        profile_picture_handle: mediaResult.id,
      });
    }

    // Update local record
    const profile = await BusinessProfile.findOne({ where: { accountId: account.id } });
    if (profile) {
      await profile.update({ profilePictureUrl: mediaResult?.id || null });
    }

    logger.info('Profile photo uploaded', { accountId: account.id, mediaId: mediaResult?.id });
    return success(res, { mediaId: mediaResult?.id }, 'Profile photo uploaded successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  uploadProfilePhoto,
};
