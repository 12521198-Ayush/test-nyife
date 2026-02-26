'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const { uploadCSV, uploadMedia } = require('../middlewares/upload.middleware');
const {
  createCampaignBody,
  updateCampaignBody,
  campaignIdParam,
  recipientIdParam,
  listCampaignsQuery,
  listRecipientsQuery,
} = require('../utils/validators');
const campaignController = require('../controllers/campaign.controller');

const router = Router();

// List campaigns
router.get(
  '/',
  validate(listCampaignsQuery, 'query'),
  campaignController.listCampaigns,
);

// Create campaign
router.post(
  '/',
  validate(createCampaignBody, 'body'),
  campaignController.createCampaign,
);

// Get single campaign
router.get(
  '/:id',
  validate(campaignIdParam, 'params'),
  campaignController.getCampaign,
);

// Update campaign
router.put(
  '/:id',
  validate(campaignIdParam, 'params'),
  validate(updateCampaignBody, 'body'),
  campaignController.updateCampaign,
);

// Delete campaign
router.delete(
  '/:id',
  validate(campaignIdParam, 'params'),
  campaignController.deleteCampaign,
);

// Start campaign
router.post(
  '/:id/start',
  validate(campaignIdParam, 'params'),
  campaignController.startCampaign,
);

// Pause campaign
router.post(
  '/:id/pause',
  validate(campaignIdParam, 'params'),
  campaignController.pauseCampaign,
);

// Cancel campaign
router.post(
  '/:id/cancel',
  validate(campaignIdParam, 'params'),
  campaignController.cancelCampaign,
);

// Retry failed recipients
router.post(
  '/:id/retry-failed',
  validate(campaignIdParam, 'params'),
  campaignController.retryFailed,
);

// List recipients (paginated)
router.get(
  '/:id/recipients',
  validate(campaignIdParam, 'params'),
  validate(listRecipientsQuery, 'query'),
  campaignController.listRecipients,
);

// Import recipients from CSV
router.post(
  '/:id/recipients/import',
  validate(campaignIdParam, 'params'),
  uploadCSV.single('file'),
  campaignController.importRecipients,
);

// Delete single recipient
router.delete(
  '/:id/recipients/:recipientId',
  validate(recipientIdParam, 'params'),
  campaignController.deleteRecipient,
);

// Get campaign analytics
router.get(
  '/:id/analytics',
  validate(campaignIdParam, 'params'),
  campaignController.getAnalytics,
);

// Upload header media
router.post(
  '/:id/media',
  validate(campaignIdParam, 'params'),
  uploadMedia.single('media'),
  campaignController.uploadMedia,
);

module.exports = router;
