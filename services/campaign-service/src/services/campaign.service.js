'use strict';

const { Op } = require('sequelize');
const axios = require('axios');
const { createLogger, NotFoundError, ValidationError, PlanLimitError } = require('../../../../shared');
const db = require('../models');
const { publishCampaignMessagesSend } = require('../kafka/producers');

const logger = createLogger('campaign-service:campaign-service');

const { Campaign, CampaignRecipient, CampaignAnalytics, sequelize } = db;

// ─── CRUD ────────────────────────────────────────────────────────────────────

/**
 * List campaigns for an organisation.
 */
async function listCampaigns(organizationId, filters = {}, page = 1, limit = 20) {
  const where = { organizationId };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${filters.search}%` } },
      { templateName: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await Campaign.findAndCountAll({
    where,
    include: [
      { model: CampaignAnalytics, as: 'analytics' },
    ],
    order: [['created_at', 'DESC']],
    limit,
    offset,
    distinct: true,
  });

  return { campaigns: rows, total: count };
}

/**
 * Get a single campaign by ID.
 */
async function getCampaignById(campaignId, organizationId) {
  const campaign = await Campaign.findOne({
    where: { id: campaignId, organizationId },
    include: [
      { model: CampaignAnalytics, as: 'analytics' },
    ],
  });

  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }

  return campaign;
}

/**
 * Create a new campaign.
 */
async function createCampaign(organizationId, userId, data) {
  // Check plan limits
  await checkPlanLimits(organizationId);

  const campaign = await Campaign.create({
    organizationId,
    userId,
    name: data.name,
    whatsappAccountId: data.whatsappAccountId || null,
    templateId: data.templateId || null,
    templateName: data.templateName || null,
    templateLanguage: data.templateLanguage || null,
    variableMapping: data.variableMapping || null,
    recipientSource: data.recipientSource || 'contacts',
    recipientFilter: data.recipientFilter || null,
    status: 'draft',
    scheduledAt: data.scheduledAt || null,
    throttleRate: data.throttleRate || 10,
    headerMediaUrl: data.headerMediaUrl || null,
    headerMediaType: data.headerMediaType || null,
  });

  // Create analytics record
  await CampaignAnalytics.create({ campaignId: campaign.id });

  logger.info('Campaign created', { campaignId: campaign.id, organizationId });

  return campaign.reload({
    include: [{ model: CampaignAnalytics, as: 'analytics' }],
  });
}

/**
 * Update a draft campaign.
 */
async function updateCampaign(campaignId, organizationId, data) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
    throw new ValidationError('Only draft or scheduled campaigns can be updated');
  }

  const updates = {};
  const allowedFields = [
    'name', 'whatsappAccountId', 'templateId', 'templateName',
    'templateLanguage', 'variableMapping', 'recipientSource',
    'recipientFilter', 'scheduledAt', 'throttleRate',
    'headerMediaUrl', 'headerMediaType',
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  }

  await campaign.update(updates);
  logger.info('Campaign updated', { campaignId });

  return campaign.reload({
    include: [{ model: CampaignAnalytics, as: 'analytics' }],
  });
}

/**
 * Soft delete a campaign.
 */
async function deleteCampaign(campaignId, organizationId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (['processing', 'queued'].includes(campaign.status)) {
    throw new ValidationError('Cannot delete an active campaign. Pause or cancel it first.');
  }

  await campaign.destroy(); // paranoid soft delete
  logger.info('Campaign soft-deleted', { campaignId });
}

// ─── Campaign Actions ────────────────────────────────────────────────────────

/**
 * Start a campaign.
 * 1. Fetch recipients based on recipientSource/Filter
 * 2. Create CampaignRecipient records
 * 3. Set status=processing
 * 4. Batch publish to Kafka
 */
async function startCampaign(campaignId, organizationId, userId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (!['draft', 'scheduled'].includes(campaign.status)) {
    throw new ValidationError('Campaign can only be started from draft or scheduled status');
  }

  if (!campaign.whatsappAccountId) {
    throw new ValidationError('WhatsApp account is required to start a campaign');
  }

  if (!campaign.templateName) {
    throw new ValidationError('Template is required to start a campaign');
  }

  // Check plan limits for message count
  await checkMessageLimits(organizationId);

  // Fetch recipients from contact-service
  const contacts = await fetchRecipients(organizationId, campaign);

  if (!contacts || contacts.length === 0) {
    throw new ValidationError('No recipients found for this campaign');
  }

  // Create CampaignRecipient records in bulk
  const recipientRecords = contacts.map((contact) => ({
    campaignId: campaign.id,
    contactId: contact.id || null,
    phone: contact.phone,
    contactName: contact.name || null,
    templateParams: buildTemplateParams(contact, campaign.variableMapping),
    status: 'queued',
  }));

  await CampaignRecipient.bulkCreate(recipientRecords, { ignoreDuplicates: true });

  // Update campaign
  await campaign.update({
    status: 'processing',
    startedAt: new Date(),
    totalRecipients: contacts.length,
  });

  logger.info('Campaign started', {
    campaignId: campaign.id,
    totalRecipients: contacts.length,
  });

  // Batch and publish to Kafka
  const allRecipients = await CampaignRecipient.findAll({
    where: { campaignId: campaign.id, status: 'queued' },
    attributes: ['id', 'phone', 'templateParams'],
  });

  await publishBatches(campaign, allRecipients, organizationId, userId);

  return campaign.reload({
    include: [{ model: CampaignAnalytics, as: 'analytics' }],
  });
}

/**
 * Pause a campaign.
 */
async function pauseCampaign(campaignId, organizationId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (campaign.status !== 'processing') {
    throw new ValidationError('Only processing campaigns can be paused');
  }

  await campaign.update({ status: 'paused' });
  logger.info('Campaign paused', { campaignId });

  return campaign.reload();
}

/**
 * Cancel a campaign.
 */
async function cancelCampaign(campaignId, organizationId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (!['processing', 'paused', 'scheduled', 'queued'].includes(campaign.status)) {
    throw new ValidationError('Campaign cannot be cancelled in its current status');
  }

  await campaign.update({
    status: 'cancelled',
    completedAt: new Date(),
  });

  // Mark all remaining queued recipients as failed
  await CampaignRecipient.update(
    { status: 'failed', errorMessage: 'Campaign cancelled', failedAt: new Date() },
    { where: { campaignId, status: 'queued' } },
  );

  logger.info('Campaign cancelled', { campaignId });
  return campaign.reload();
}

/**
 * Retry all failed recipients in a campaign.
 */
async function retryFailed(campaignId, organizationId, userId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (!['completed', 'paused', 'failed'].includes(campaign.status)) {
    throw new ValidationError('Can only retry failed recipients from completed, paused, or failed campaigns');
  }

  // Reset failed recipients to queued
  const [affectedCount] = await CampaignRecipient.update(
    {
      status: 'queued',
      errorMessage: null,
      failedAt: null,
      retryCount: sequelize.literal('retry_count + 1'),
    },
    { where: { campaignId, status: 'failed' } },
  );

  if (affectedCount === 0) {
    throw new ValidationError('No failed recipients to retry');
  }

  // Update campaign status
  await campaign.update({
    status: 'processing',
    failedCount: sequelize.literal(`failed_count - ${affectedCount}`),
  });

  // Fetch and re-publish
  const failedRecipients = await CampaignRecipient.findAll({
    where: { campaignId, status: 'queued' },
    attributes: ['id', 'phone', 'templateParams'],
  });

  await publishBatches(campaign, failedRecipients, organizationId, userId);

  logger.info('Campaign retry initiated', { campaignId, retriedCount: affectedCount });

  return campaign.reload({
    include: [{ model: CampaignAnalytics, as: 'analytics' }],
  });
}

/**
 * Get campaign analytics.
 */
async function getAnalytics(campaignId, organizationId) {
  const campaign = await getCampaignById(campaignId, organizationId);

  let analytics = await CampaignAnalytics.findOne({
    where: { campaignId },
  });

  if (!analytics) {
    analytics = await CampaignAnalytics.create({ campaignId });
  }

  return {
    campaign: {
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      totalRecipients: campaign.totalRecipients,
      sentCount: campaign.sentCount,
      deliveredCount: campaign.deliveredCount,
      readCount: campaign.readCount,
      failedCount: campaign.failedCount,
      costAmount: campaign.costAmount,
      startedAt: campaign.startedAt,
      completedAt: campaign.completedAt,
    },
    analytics,
  };
}

/**
 * Update header media URL for a campaign.
 */
async function updateHeaderMedia(campaignId, organizationId, mediaUrl, mediaType) {
  const campaign = await getCampaignById(campaignId, organizationId);

  if (campaign.status !== 'draft') {
    throw new ValidationError('Can only update media on draft campaigns');
  }

  await campaign.update({
    headerMediaUrl: mediaUrl,
    headerMediaType: mediaType,
  });

  return campaign.reload();
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Check plan limits for campaigns per month.
 */
async function checkPlanLimits(organizationId) {
  try {
    const subscriptionUrl = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';
    const response = await axios.get(`${subscriptionUrl}/api/v1/subscriptions/current`, {
      headers: { 'x-organization-id': organizationId },
      timeout: 5000,
    });

    const subscription = response.data?.data;
    if (!subscription) return; // No subscription info, allow

    const limits = subscription.plan?.limits || {};
    const campaignsPerMonth = limits.campaignsPerMonth;

    if (campaignsPerMonth !== undefined && campaignsPerMonth !== null) {
      // Count campaigns created this month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const count = await Campaign.count({
        where: {
          organizationId,
          createdAt: { [Op.gte]: startOfMonth },
        },
      });

      if (count >= campaignsPerMonth) {
        throw new PlanLimitError(`Campaign limit reached (${campaignsPerMonth} per month)`);
      }
    }
  } catch (err) {
    if (err instanceof PlanLimitError) throw err;
    logger.warn('Could not check plan limits', { error: err.message });
    // Allow if service unavailable
  }
}

/**
 * Check message sending limits.
 */
async function checkMessageLimits(organizationId) {
  try {
    const subscriptionUrl = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';
    const response = await axios.get(`${subscriptionUrl}/api/v1/subscriptions/current`, {
      headers: { 'x-organization-id': organizationId },
      timeout: 5000,
    });

    const subscription = response.data?.data;
    if (!subscription) return;

    const limits = subscription.plan?.limits || {};
    const messagesPerMonth = limits.messagesPerMonth;

    if (messagesPerMonth !== undefined && messagesPerMonth !== null) {
      const walletUrl = process.env.WALLET_SERVICE_URL || 'http://localhost:3005';
      const usageResponse = await axios.get(`${walletUrl}/api/v1/wallets/usage/monthly`, {
        headers: { 'x-organization-id': organizationId },
        timeout: 5000,
      });

      const usage = usageResponse.data?.data;
      if (usage && usage.messagesUsed >= messagesPerMonth) {
        throw new PlanLimitError(`Monthly message limit reached (${messagesPerMonth})`);
      }
    }
  } catch (err) {
    if (err instanceof PlanLimitError) throw err;
    logger.warn('Could not check message limits', { error: err.message });
  }
}

/**
 * Fetch recipients from contact-service based on campaign config.
 */
async function fetchRecipients(organizationId, campaign) {
  const contactServiceUrl = process.env.CONTACT_SERVICE_URL || 'http://localhost:3007';

  try {
    let url = `${contactServiceUrl}/api/v1/contacts`;
    const params = { limit: 10000 };

    switch (campaign.recipientSource) {
      case 'all':
        // Fetch all contacts
        break;

      case 'contacts':
        if (campaign.recipientFilter?.contactIds?.length > 0) {
          params.ids = campaign.recipientFilter.contactIds.join(',');
        }
        break;

      case 'groups':
        if (campaign.recipientFilter?.groupIds?.length > 0) {
          params.groupIds = campaign.recipientFilter.groupIds.join(',');
        }
        break;

      case 'tags':
        if (campaign.recipientFilter?.tagIds?.length > 0) {
          params.tagIds = campaign.recipientFilter.tagIds.join(',');
          params.tagLogic = campaign.recipientFilter.tagLogic || 'or';
        }
        break;

      default:
        break;
    }

    const response = await axios.get(url, {
      params,
      headers: { 'x-organization-id': organizationId },
      timeout: 30000,
    });

    return response.data?.data || [];
  } catch (err) {
    logger.error('Failed to fetch recipients from contact-service', { error: err.message });
    throw new ValidationError('Failed to fetch recipients. Please try again.');
  }
}

/**
 * Build template params from contact data and variable mapping.
 */
function buildTemplateParams(contact, variableMapping) {
  if (!variableMapping) return null;

  const params = {};
  for (const [templateVar, contactField] of Object.entries(variableMapping)) {
    params[templateVar] = contact[contactField] || '';
  }
  return params;
}

/**
 * Batch recipients and publish to Kafka with throttle delays.
 */
async function publishBatches(campaign, recipients, organizationId, userId) {
  const BATCH_SIZE = 100;
  const batches = [];

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    batches.push(recipients.slice(i, i + BATCH_SIZE));
  }

  const delayBetweenBatches = Math.ceil(BATCH_SIZE / (campaign.throttleRate || 10)) * 1000;

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];

    const payload = {
      campaignId: campaign.id,
      userId,
      orgId: organizationId,
      wabaId: campaign.whatsappAccountId,
      templateName: campaign.templateName,
      templateLanguage: campaign.templateLanguage || 'en_US',
      headerMediaUrl: campaign.headerMediaUrl || null,
      headerMediaType: campaign.headerMediaType || null,
      batchIndex: i,
      totalBatches: batches.length,
      recipients: batch.map((r) => ({
        recipientId: r.id,
        phone: r.phone,
        variables: r.templateParams,
      })),
    };

    await publishCampaignMessagesSend(campaign.id, payload);

    // Throttle delay between batches (except the last one)
    if (i < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayBetweenBatches));
    }
  }

  logger.info('All batches published to Kafka', {
    campaignId: campaign.id,
    totalBatches: batches.length,
    totalRecipients: recipients.length,
  });
}

module.exports = {
  listCampaigns,
  getCampaignById,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  startCampaign,
  pauseCampaign,
  cancelCampaign,
  retryFailed,
  getAnalytics,
  updateHeaderMedia,
};
