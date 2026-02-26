'use strict';

const fs = require('fs');
const csv = require('csv-parser');
const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { createLogger, NotFoundError, ValidationError } = require('../../../../shared');
const db = require('../models');

const logger = createLogger('campaign-service:recipient-service');

const { CampaignRecipient, Campaign } = db;

/**
 * List recipients for a campaign with pagination.
 */
async function listRecipients(campaignId, organizationId, filters = {}, page = 1, limit = 50) {
  // Verify campaign belongs to org
  const campaign = await Campaign.findOne({
    where: { id: campaignId, organizationId },
  });

  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }

  const where = { campaignId };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.search) {
    where[Op.or] = [
      { phone: { [Op.like]: `%${filters.search}%` } },
      { contactName: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await CampaignRecipient.findAndCountAll({
    where,
    order: [['created_at', 'ASC']],
    limit,
    offset,
  });

  return { recipients: rows, total: count };
}

/**
 * Delete a single recipient from a campaign.
 */
async function deleteRecipient(campaignId, recipientId, organizationId) {
  const campaign = await Campaign.findOne({
    where: { id: campaignId, organizationId },
  });

  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }

  if (campaign.status !== 'draft') {
    throw new ValidationError('Can only remove recipients from draft campaigns');
  }

  const recipient = await CampaignRecipient.findOne({
    where: { id: recipientId, campaignId },
  });

  if (!recipient) {
    throw new NotFoundError('Recipient not found');
  }

  await recipient.destroy();
  logger.info('Recipient removed', { recipientId, campaignId });
}

/**
 * Import recipients from a CSV file.
 * Expected CSV columns: phone, name (optional), and any template variable columns.
 */
async function importFromCSV(campaignId, organizationId, filePath) {
  const campaign = await Campaign.findOne({
    where: { id: campaignId, organizationId },
  });

  if (!campaign) {
    throw new NotFoundError('Campaign not found');
  }

  if (campaign.status !== 'draft') {
    throw new ValidationError('Can only import recipients to draft campaigns');
  }

  return new Promise((resolve, reject) => {
    const recipients = [];
    let rowCount = 0;
    let errorCount = 0;
    const errors = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        rowCount++;

        // Validate phone field
        const phone = (row.phone || row.Phone || row.PHONE || '').toString().trim();
        if (!phone) {
          errorCount++;
          errors.push({ row: rowCount, error: 'Missing phone number' });
          return;
        }

        const contactName = (row.name || row.Name || row.NAME || row.contact_name || '').toString().trim() || null;

        // Build template params from remaining columns
        const templateParams = {};
        const skipFields = ['phone', 'Phone', 'PHONE', 'name', 'Name', 'NAME', 'contact_name'];
        for (const [key, value] of Object.entries(row)) {
          if (!skipFields.includes(key) && value) {
            templateParams[key] = value.toString().trim();
          }
        }

        recipients.push({
          id: uuidv4(),
          campaignId,
          contactId: null,
          phone,
          contactName,
          templateParams: Object.keys(templateParams).length > 0 ? templateParams : null,
          status: 'queued',
        });
      })
      .on('end', async () => {
        try {
          if (recipients.length > 0) {
            await CampaignRecipient.bulkCreate(recipients, { ignoreDuplicates: true });
          }

          // Clean up the uploaded file
          fs.unlink(filePath, (err) => {
            if (err) logger.warn('Failed to clean up CSV file', { filePath, error: err.message });
          });

          logger.info('CSV import completed', {
            campaignId,
            totalRows: rowCount,
            imported: recipients.length,
            errors: errorCount,
          });

          resolve({
            totalRows: rowCount,
            imported: recipients.length,
            errorCount,
            errors: errors.slice(0, 50), // Return first 50 errors max
          });
        } catch (err) {
          reject(err);
        }
      })
      .on('error', (err) => {
        logger.error('CSV parse error', { error: err.message });
        reject(new ValidationError('Failed to parse CSV file'));
      });
  });
}

module.exports = {
  listRecipients,
  deleteRecipient,
  importFromCSV,
};
