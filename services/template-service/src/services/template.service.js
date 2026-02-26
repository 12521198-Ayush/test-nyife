'use strict';

const axios = require('axios');
const { Op } = require('sequelize');
const {
  createLogger,
  NotFoundError,
  ValidationError,
  PlanLimitError,
  ConflictError,
  decrypt,
} = require('../../../../shared');
const db = require('../models');
const { getRedisClient } = require('../config/redis');
const { publishTemplateCreated, publishTemplateSubmitted } = require('../kafka/producers');

const logger = createLogger('template-service:service');

const META_GRAPH_URL = process.env.META_GRAPH_URL || 'https://graph.facebook.com';
const META_API_VERSION = process.env.META_API_VERSION || 'v18.0';
const WHATSAPP_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || 'http://localhost:3008';
const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Fetch WhatsApp account details (including encrypted access token) from whatsapp-service.
 */
async function fetchWhatsAppAccount(accountId, headers = {}) {
  const { data } = await axios.get(
    `${WHATSAPP_SERVICE_URL}/api/v1/whatsapp/accounts/${accountId}`,
    {
      headers: {
        'x-user-id': headers.userId || '',
        'x-organization-id': headers.organizationId || '',
      },
      timeout: 5000,
    },
  );
  return data.data;
}

/**
 * Check plan template limit via subscription-service.
 */
async function checkPlanLimit(organizationId) {
  try {
    const { data } = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/usage`,
      {
        headers: { 'x-organization-id': organizationId },
        timeout: 5000,
      },
    );
    const usage = data.data;
    if (usage && usage.templates !== undefined && usage.templatesLimit !== undefined) {
      if (usage.templates >= usage.templatesLimit) {
        throw new PlanLimitError('Template limit reached for your current plan');
      }
    }
  } catch (err) {
    if (err instanceof PlanLimitError) throw err;
    logger.warn('Could not check plan limit, allowing', { error: err.message });
  }
}

/**
 * Build Meta API components array from template fields.
 */
function buildMetaComponents(template) {
  const components = [];

  // HEADER
  if (template.headerType) {
    const header = { type: 'HEADER' };
    if (template.headerType === 'TEXT') {
      header.format = 'TEXT';
      header.text = template.headerContent || '';
    } else {
      header.format = template.headerType; // IMAGE, VIDEO, DOCUMENT
      if (template.headerContent) {
        header.example = { header_handle: [template.headerContent] };
      }
    }
    components.push(header);
  }

  // BODY
  if (template.bodyText) {
    const body = { type: 'BODY', text: template.bodyText };
    // Detect variables like {{1}}, {{2}} etc.
    const varMatches = template.bodyText.match(/\{\{\d+\}\}/g);
    if (varMatches && template.sampleValues && template.sampleValues.body) {
      body.example = { body_text: [template.sampleValues.body] };
    }
    components.push(body);
  }

  // FOOTER
  if (template.footerText) {
    components.push({ type: 'FOOTER', text: template.footerText });
  }

  // BUTTONS
  if (template.buttons && template.buttons.length > 0) {
    const buttons = template.buttons.map((btn) => {
      const mapped = { type: btn.type, text: btn.text };
      if (btn.type === 'URL' && btn.url) mapped.url = btn.url;
      if (btn.type === 'PHONE_NUMBER' && btn.phone_number) mapped.phone_number = btn.phone_number;
      if (btn.type === 'COPY_CODE' && btn.code) mapped.example = btn.code;
      if (btn.type === 'FLOW') {
        if (btn.flow_id) mapped.flow_id = btn.flow_id;
        if (btn.flow_action) mapped.flow_action = btn.flow_action;
      }
      return mapped;
    });
    components.push({ type: 'BUTTONS', buttons });
  }

  return components;
}

// ─── Service Methods ──────────────────────────────────────────────────────────

/**
 * List templates with filters and pagination.
 */
async function list({ organizationId, page = 1, limit = 20, status, category, search, whatsappAccountId }) {
  const where = { organizationId };
  if (status) where.status = status;
  if (category) where.category = category;
  if (whatsappAccountId) where.whatsappAccountId = whatsappAccountId;
  if (search) {
    where.name = { [Op.like]: `%${search}%` };
  }

  const offset = (page - 1) * limit;

  return db.Template.findAndCountAll({
    where,
    limit: Number(limit),
    offset,
    order: [['createdAt', 'DESC']],
    include: [{ model: db.TemplateUsage, as: 'usages', required: false }],
  });
}

/**
 * Create a new template.
 */
async function create(data) {
  const {
    userId, organizationId, whatsappAccountId,
    name, language, category, components,
    headerType, headerContent, bodyText, footerText,
    buttons, sampleValues,
  } = data;

  // Check plan limit
  await checkPlanLimit(organizationId);

  // Check for duplicate name+language within org
  const existing = await db.Template.findOne({
    where: { organizationId, whatsappAccountId, name, language },
  });
  if (existing) {
    throw new ConflictError(`Template "${name}" with language "${language}" already exists`);
  }

  const template = await db.Template.create({
    userId,
    organizationId,
    whatsappAccountId,
    name,
    language: language || 'en_US',
    category,
    components: components || null,
    headerType: headerType || null,
    headerContent: headerContent || null,
    bodyText,
    footerText: footerText || null,
    buttons: buttons || null,
    sampleValues: sampleValues || null,
    status: 'draft',
  });

  // Publish Kafka event
  await publishTemplateCreated(organizationId, {
    templateId: template.id,
    name: template.name,
    organizationId,
  });

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${organizationId}`);

  logger.info('Template created', { templateId: template.id, name });
  return template;
}

/**
 * Get template by ID.
 */
async function getById(id, organizationId) {
  const template = await db.Template.findOne({
    where: { id, organizationId },
    include: [{ model: db.TemplateUsage, as: 'usages', required: false }],
  });
  if (!template) throw new NotFoundError('Template not found');
  return template;
}

/**
 * Update template (only if draft or rejected).
 */
async function update(id, organizationId, data) {
  const template = await db.Template.findOne({ where: { id, organizationId } });
  if (!template) throw new NotFoundError('Template not found');

  if (!['draft', 'rejected'].includes(template.status)) {
    throw new ValidationError('Only draft or rejected templates can be updated');
  }

  await template.update(data);

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${organizationId}`);
  await redis.del(`template:${id}`);

  logger.info('Template updated', { templateId: id });
  return template;
}

/**
 * Soft-delete template. Also delete from Meta if submitted.
 */
async function remove(id, organizationId) {
  const template = await db.Template.findOne({ where: { id, organizationId } });
  if (!template) throw new NotFoundError('Template not found');

  // If template was submitted to Meta, delete it there too
  if (template.metaTemplateId) {
    try {
      const account = await fetchWhatsAppAccount(template.whatsappAccountId, { organizationId });
      const accessToken = decrypt(account.accessToken);
      await axios.delete(
        `${META_GRAPH_URL}/${META_API_VERSION}/${account.wabaId}/message_templates`,
        {
          params: { name: template.name },
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 10000,
        },
      );
      logger.info('Template deleted from Meta', { metaTemplateId: template.metaTemplateId });
    } catch (err) {
      logger.error('Failed to delete template from Meta', {
        templateId: id,
        error: err.response?.data || err.message,
      });
    }
  }

  await template.destroy(); // paranoid soft delete

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${organizationId}`);
  await redis.del(`template:${id}`);

  logger.info('Template soft-deleted', { templateId: id });
}

/**
 * Submit template to Meta for approval.
 */
async function submitToMeta(id, organizationId) {
  const template = await db.Template.findOne({ where: { id, organizationId } });
  if (!template) throw new NotFoundError('Template not found');

  if (!['draft', 'rejected'].includes(template.status)) {
    throw new ValidationError('Only draft or rejected templates can be submitted');
  }

  // Fetch WhatsApp account
  const account = await fetchWhatsAppAccount(template.whatsappAccountId, { organizationId });
  const accessToken = decrypt(account.accessToken);

  // Build components for Meta API
  const components = template.components || buildMetaComponents(template);

  // POST to Meta
  const { data: metaResponse } = await axios.post(
    `${META_GRAPH_URL}/${META_API_VERSION}/${account.wabaId}/message_templates`,
    {
      name: template.name,
      language: template.language,
      category: template.category,
      components,
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    },
  );

  // Update local record
  await template.update({
    metaTemplateId: metaResponse.id,
    status: 'pending',
    components,
  });

  // Publish Kafka event
  await publishTemplateSubmitted(organizationId, {
    templateId: template.id,
    metaTemplateId: metaResponse.id,
    name: template.name,
    organizationId,
  });

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${organizationId}`);
  await redis.del(`template:${id}`);

  logger.info('Template submitted to Meta', { templateId: id, metaTemplateId: metaResponse.id });
  return template.reload();
}

/**
 * Sync all templates from Meta (paginated).
 */
async function syncFromMeta(organizationId, whatsappAccountId) {
  if (!whatsappAccountId) {
    throw new ValidationError('whatsappAccountId is required for sync');
  }

  const account = await fetchWhatsAppAccount(whatsappAccountId, { organizationId });
  const accessToken = decrypt(account.accessToken);

  let url = `${META_GRAPH_URL}/${META_API_VERSION}/${account.wabaId}/message_templates`;
  let allTemplates = [];
  let synced = 0;
  let created = 0;
  let updated = 0;

  // Paginate through Meta results
  while (url) {
    const { data: metaResponse } = await axios.get(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { limit: 100 },
      timeout: 15000,
    });

    const templates = metaResponse.data || [];
    allTemplates = allTemplates.concat(templates);

    // Process each template
    for (const metaTpl of templates) {
      const existing = await db.Template.findOne({
        where: { organizationId, metaTemplateId: String(metaTpl.id) },
        paranoid: false,
      });

      const statusMap = {
        APPROVED: 'approved',
        REJECTED: 'rejected',
        PENDING: 'pending',
        PAUSED: 'paused',
        DISABLED: 'disabled',
      };
      const mappedStatus = statusMap[metaTpl.status] || 'draft';

      // Extract components info
      let headerType = null;
      let headerContent = null;
      let bodyText = '';
      let footerText = null;
      let buttons = null;

      if (metaTpl.components) {
        for (const comp of metaTpl.components) {
          if (comp.type === 'HEADER') {
            headerType = comp.format || 'TEXT';
            headerContent = comp.text || null;
          } else if (comp.type === 'BODY') {
            bodyText = comp.text || '';
          } else if (comp.type === 'FOOTER') {
            footerText = comp.text || null;
          } else if (comp.type === 'BUTTONS') {
            buttons = comp.buttons || null;
          }
        }
      }

      if (existing) {
        await existing.update({
          status: mappedStatus,
          components: metaTpl.components || existing.components,
          headerType,
          headerContent,
          bodyText: bodyText || existing.bodyText,
          footerText,
          buttons,
          qualityScore: metaTpl.quality_score?.score || existing.qualityScore,
          rejectionReason: metaTpl.rejected_reason || existing.rejectionReason,
          deletedAt: null, // restore if soft-deleted
        });
        updated++;
      } else {
        await db.Template.create({
          organizationId,
          userId: account.userId,
          whatsappAccountId,
          metaTemplateId: String(metaTpl.id),
          name: metaTpl.name,
          language: metaTpl.language,
          category: metaTpl.category,
          status: mappedStatus,
          components: metaTpl.components || null,
          headerType,
          headerContent,
          bodyText: bodyText || metaTpl.name,
          footerText,
          buttons,
          qualityScore: metaTpl.quality_score?.score || null,
          rejectionReason: metaTpl.rejected_reason || null,
        });
        created++;
      }
      synced++;
    }

    // Next page
    url = metaResponse.paging?.next || null;
  }

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${organizationId}`);

  logger.info('Templates synced from Meta', { synced, created, updated });
  return { synced, created, updated, total: allTemplates.length };
}

/**
 * Duplicate a template with " (Copy)" suffix.
 */
async function duplicate(id, organizationId, userId) {
  const original = await db.Template.findOne({ where: { id, organizationId } });
  if (!original) throw new NotFoundError('Template not found');

  const newName = `${original.name}_copy`;

  const copy = await db.Template.create({
    organizationId,
    userId,
    whatsappAccountId: original.whatsappAccountId,
    name: newName,
    language: original.language,
    category: original.category,
    status: 'draft',
    components: original.components,
    headerType: original.headerType,
    headerContent: original.headerContent,
    bodyText: original.bodyText,
    footerText: original.footerText,
    buttons: original.buttons,
    sampleValues: original.sampleValues,
  });

  logger.info('Template duplicated', { originalId: id, copyId: copy.id });
  return copy;
}

/**
 * Upload media to Meta for template header.
 */
async function uploadMedia(organizationId, whatsappAccountId, file) {
  if (!whatsappAccountId) {
    throw new ValidationError('whatsappAccountId is required');
  }

  const account = await fetchWhatsAppAccount(whatsappAccountId, { organizationId });
  const accessToken = decrypt(account.accessToken);

  // Upload to Meta Media API
  const FormData = require('form-data');
  const formData = new FormData();
  formData.append('file', file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
  });
  formData.append('messaging_product', 'whatsapp');
  formData.append('type', file.mimetype);

  const { data: mediaResponse } = await axios.post(
    `${META_GRAPH_URL}/${META_API_VERSION}/${account.phoneNumberId}/media`,
    formData,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...formData.getHeaders(),
      },
      timeout: 30000,
    },
  );

  logger.info('Media uploaded for template', { mediaId: mediaResponse.id });
  return { mediaId: mediaResponse.id, handle: mediaResponse.id };
}

/**
 * Update template status from webhook event.
 */
async function updateStatusFromWebhook({ metaTemplateId, status, reason }) {
  const template = await db.Template.findOne({
    where: { metaTemplateId: String(metaTemplateId) },
  });
  if (!template) {
    logger.warn('Template not found for webhook status update', { metaTemplateId });
    return null;
  }

  const statusMap = {
    APPROVED: 'approved',
    REJECTED: 'rejected',
    PENDING: 'pending',
    PAUSED: 'paused',
    DISABLED: 'disabled',
    approved: 'approved',
    rejected: 'rejected',
    pending: 'pending',
    paused: 'paused',
    disabled: 'disabled',
  };

  const newStatus = statusMap[status] || template.status;
  const updateData = { status: newStatus };
  if (reason) updateData.rejectionReason = reason;

  await template.update(updateData);

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`templates:org:${template.organizationId}`);
  await redis.del(`template:${template.id}`);

  logger.info('Template status updated from webhook', {
    templateId: template.id,
    metaTemplateId,
    newStatus,
  });

  return template;
}

module.exports = {
  list,
  create,
  getById,
  update,
  remove,
  submitToMeta,
  syncFromMeta,
  duplicate,
  uploadMedia,
  updateStatusFromWebhook,
};
