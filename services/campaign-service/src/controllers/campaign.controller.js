'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const campaignService = require('../services/campaign.service');
const recipientService = require('../services/recipient.service');

const logger = createLogger('campaign-service:campaign-controller');

/**
 * GET / — list campaigns
 */
async function listCampaigns(req, res, next) {
  try {
    const { status, search, page, limit } = req.query;
    const { campaigns, total } = await campaignService.listCampaigns(
      req.user.organizationId,
      { status, search },
      page,
      limit,
    );
    return paginated(res, campaigns, total, page, limit, 'Campaigns retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST / — create campaign
 */
async function createCampaign(req, res, next) {
  try {
    const campaign = await campaignService.createCampaign(
      req.user.organizationId,
      req.user.id,
      req.body,
    );
    return created(res, campaign, 'Campaign created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — get single campaign
 */
async function getCampaign(req, res, next) {
  try {
    const campaign = await campaignService.getCampaignById(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, campaign, 'Campaign retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id — update campaign
 */
async function updateCampaign(req, res, next) {
  try {
    const campaign = await campaignService.updateCampaign(
      req.params.id,
      req.user.organizationId,
      req.body,
    );
    return success(res, campaign, 'Campaign updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id — delete campaign
 */
async function deleteCampaign(req, res, next) {
  try {
    await campaignService.deleteCampaign(req.params.id, req.user.organizationId);
    return success(res, null, 'Campaign deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/start — start campaign
 */
async function startCampaign(req, res, next) {
  try {
    const campaign = await campaignService.startCampaign(
      req.params.id,
      req.user.organizationId,
      req.user.id,
    );

    // Emit Socket.IO event
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${req.user.id}`).emit('campaign_started', {
        campaignId: campaign.id,
        name: campaign.name,
        totalRecipients: campaign.totalRecipients,
      });
    }

    return success(res, campaign, 'Campaign started');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/pause — pause campaign
 */
async function pauseCampaign(req, res, next) {
  try {
    const campaign = await campaignService.pauseCampaign(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, campaign, 'Campaign paused');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/cancel — cancel campaign
 */
async function cancelCampaign(req, res, next) {
  try {
    const campaign = await campaignService.cancelCampaign(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, campaign, 'Campaign cancelled');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/retry-failed — retry failed recipients
 */
async function retryFailed(req, res, next) {
  try {
    const campaign = await campaignService.retryFailed(
      req.params.id,
      req.user.organizationId,
      req.user.id,
    );
    return success(res, campaign, 'Retry initiated for failed recipients');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id/recipients — list recipients
 */
async function listRecipients(req, res, next) {
  try {
    const { status, search, page, limit } = req.query;
    const { recipients, total } = await recipientService.listRecipients(
      req.params.id,
      req.user.organizationId,
      { status, search },
      page,
      limit,
    );
    return paginated(res, recipients, total, page, limit, 'Recipients retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/recipients/import — import recipients from CSV
 */
async function importRecipients(req, res, next) {
  try {
    if (!req.file) {
      return next(new (require('../../../../shared').ValidationError)('CSV file is required'));
    }

    const result = await recipientService.importFromCSV(
      req.params.id,
      req.user.organizationId,
      req.file.path,
    );

    return success(res, result, 'Recipients imported');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id/recipients/:recipientId — delete a recipient
 */
async function deleteRecipient(req, res, next) {
  try {
    await recipientService.deleteRecipient(
      req.params.id,
      req.params.recipientId,
      req.user.organizationId,
    );
    return success(res, null, 'Recipient removed');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id/analytics — get campaign analytics
 */
async function getAnalytics(req, res, next) {
  try {
    const data = await campaignService.getAnalytics(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, data, 'Analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/media — upload header media
 */
async function uploadMedia(req, res, next) {
  try {
    if (!req.file) {
      return next(new (require('../../../../shared').ValidationError)('Media file is required'));
    }

    const mediaUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    const mediaType = req.file.mimetype.split('/')[0]; // image, video, audio, application

    const campaign = await campaignService.updateHeaderMedia(
      req.params.id,
      req.user.organizationId,
      mediaUrl,
      mediaType,
    );

    return success(res, campaign, 'Media uploaded');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCampaigns,
  createCampaign,
  getCampaign,
  updateCampaign,
  deleteCampaign,
  startCampaign,
  pauseCampaign,
  cancelCampaign,
  retryFailed,
  listRecipients,
  importRecipients,
  deleteRecipient,
  getAnalytics,
  uploadMedia,
};
