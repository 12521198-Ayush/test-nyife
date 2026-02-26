'use strict';

const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { parsePhoneNumber } = require('libphonenumber-js');
const axios = require('axios');
const {
  createLogger,
  NotFoundError,
  ConflictError,
  PlanLimitError,
} = require('../../../../shared');
const db = require('../models');

const logger = createLogger('contact-service:contact-service');

const { Contact, Tag, ContactTag, sequelize } = db;

const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3006';

/**
 * Check plan limits for contacts via subscription service.
 */
async function checkPlanLimit(organizationId, count = 1) {
  try {
    const { data } = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/limits`,
      { headers: { 'x-organization-id': organizationId } },
    );

    if (data?.data?.contacts) {
      const currentCount = await Contact.count({
        where: { organizationId },
      });

      if (currentCount + count > data.data.contacts.limit) {
        throw new PlanLimitError(
          `Contact limit reached. Current: ${currentCount}, Limit: ${data.data.contacts.limit}`,
        );
      }
    }
  } catch (err) {
    if (err instanceof PlanLimitError) throw err;
    // If subscription service is unavailable, allow the operation
    logger.warn('Could not check plan limits', { error: err.message });
  }
}

/**
 * Normalize phone number to E.164 format.
 */
function normalizePhoneNumber(phone) {
  try {
    const parsed = parsePhoneNumber(phone);
    if (parsed && parsed.isValid()) {
      return parsed.format('E.164');
    }
    // Try with default country
    const parsedWithCountry = parsePhoneNumber(phone, 'US');
    if (parsedWithCountry && parsedWithCountry.isValid()) {
      return parsedWithCountry.format('E.164');
    }
  } catch {
    // ignore parse errors
  }
  // Return as-is if cannot parse (user may have already formatted)
  return phone;
}

/**
 * Create a single contact.
 */
async function createContact(data, organizationId) {
  await checkPlanLimit(organizationId);

  const phoneNumber = normalizePhoneNumber(data.phoneNumber);

  // Check for duplicate within organization
  const existing = await Contact.findOne({
    where: { organizationId, phoneNumber },
  });
  if (existing) {
    throw new ConflictError('A contact with this phone number already exists in this organization');
  }

  const contact = await Contact.create({
    id: uuidv4(),
    organizationId,
    firstName: data.firstName,
    lastName: data.lastName || null,
    phoneNumber,
    email: data.email || null,
    customFields: data.customFields || {},
    assignedUserId: data.assignedUserId || null,
  });

  return contact;
}

/**
 * List contacts with search, filtering, and pagination.
 */
async function listContacts(organizationId, options = {}) {
  const {
    page = 1,
    limit = 20,
    search,
    tagId,
    assignedUserId,
    sortBy = 'createdAt',
    sortOrder = 'DESC',
  } = options;

  const where = { organizationId };
  const offset = (page - 1) * limit;

  // Search filter
  if (search) {
    where[Op.or] = [
      { firstName: { [Op.like]: `%${search}%` } },
      { lastName: { [Op.like]: `%${search}%` } },
      { phoneNumber: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } },
    ];
  }

  // Assigned user filter
  if (assignedUserId) {
    where.assignedUserId = assignedUserId;
  }

  // Build include
  const include = [
    {
      model: Tag,
      as: 'tags',
      attributes: ['id', 'name', 'color'],
      through: { attributes: [] },
    },
  ];

  // Tag filter — find contacts with a specific tag
  if (tagId) {
    include[0].where = { id: tagId };
    include[0].required = true;
  }

  // Map sortBy to underscored column names
  const sortColumnMap = {
    firstName: 'first_name',
    lastName: 'last_name',
    phoneNumber: 'phone_number',
    createdAt: 'created_at',
  };

  const { rows, count } = await Contact.findAndCountAll({
    where,
    include,
    limit,
    offset,
    order: [[sortColumnMap[sortBy] || 'created_at', sortOrder]],
    distinct: true,
  });

  return { contacts: rows, total: count, page, limit };
}

/**
 * Get a single contact by ID.
 */
async function getContactById(id, organizationId) {
  const contact = await Contact.findOne({
    where: { id, organizationId },
    include: [
      {
        model: Tag,
        as: 'tags',
        attributes: ['id', 'name', 'color'],
        through: { attributes: [] },
      },
    ],
  });

  if (!contact) {
    throw new NotFoundError('Contact not found');
  }

  return contact;
}

/**
 * Update a contact.
 */
async function updateContact(id, organizationId, data) {
  const contact = await Contact.findOne({
    where: { id, organizationId },
  });

  if (!contact) {
    throw new NotFoundError('Contact not found');
  }

  if (data.phoneNumber) {
    data.phoneNumber = normalizePhoneNumber(data.phoneNumber);

    // Check for duplicate if phone changed
    if (data.phoneNumber !== contact.phoneNumber) {
      const existing = await Contact.findOne({
        where: { organizationId, phoneNumber: data.phoneNumber, id: { [Op.ne]: id } },
      });
      if (existing) {
        throw new ConflictError('A contact with this phone number already exists');
      }
    }
  }

  await contact.update(data);

  // Reload with tags
  return getContactById(id, organizationId);
}

/**
 * Soft-delete a contact.
 */
async function deleteContact(id, organizationId) {
  const contact = await Contact.findOne({
    where: { id, organizationId },
  });

  if (!contact) {
    throw new NotFoundError('Contact not found');
  }

  await contact.destroy(); // paranoid soft-delete
  return { id };
}

/**
 * Assign a contact to a user.
 */
async function assignContact(id, organizationId, assignedUserId) {
  const contact = await Contact.findOne({
    where: { id, organizationId },
  });

  if (!contact) {
    throw new NotFoundError('Contact not found');
  }

  await contact.update({ assignedUserId });
  return contact;
}

/**
 * Bulk tag a contact (replace all tags).
 */
async function bulkTag(id, organizationId, tagIds) {
  const contact = await Contact.findOne({
    where: { id, organizationId },
  });

  if (!contact) {
    throw new NotFoundError('Contact not found');
  }

  // Verify all tags belong to this org
  const tags = await Tag.findAll({
    where: { id: tagIds, organizationId },
  });

  if (tags.length !== tagIds.length) {
    throw new NotFoundError('One or more tags not found in this organization');
  }

  // Remove existing and add new
  await ContactTag.destroy({ where: { contactId: id } });
  const contactTags = tagIds.map((tagId) => ({
    id: uuidv4(),
    contactId: id,
    tagId,
  }));
  await ContactTag.bulkCreate(contactTags);

  return getContactById(id, organizationId);
}

module.exports = {
  createContact,
  listContacts,
  getContactById,
  updateContact,
  deleteContact,
  assignContact,
  bulkTag,
  normalizePhoneNumber,
  checkPlanLimit,
};
