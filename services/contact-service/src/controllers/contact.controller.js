'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const { format } = require('fast-csv');
const contactService = require('../services/contact.service');
const importService = require('../services/import.service');
const {
  publishContactCreated,
  publishContactUpdated,
  publishContactDeleted,
  publishContactsImported,
} = require('../kafka/producers');
const db = require('../models');

const logger = createLogger('contact-service:contact-controller');

const { Contact, Tag } = db;

/**
 * POST / — Create a contact.
 */
async function createContact(req, res, next) {
  try {
    const { organizationId } = req.user;
    const contact = await contactService.createContact(req.body, organizationId);

    await publishContactCreated(organizationId, {
      contactId: contact.id,
      organizationId,
      phoneNumber: contact.phoneNumber,
    });

    logger.info('Contact created', { contactId: contact.id });
    return created(res, contact, 'Contact created successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET / — List contacts.
 */
async function listContacts(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await contactService.listContacts(organizationId, req.query);
    return paginated(res, result.contacts, result.total, result.page, result.limit);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — Get a single contact.
 */
async function getContact(req, res, next) {
  try {
    const { organizationId } = req.user;
    const contact = await contactService.getContactById(req.params.id, organizationId);
    return success(res, contact);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id — Update a contact.
 */
async function updateContact(req, res, next) {
  try {
    const { organizationId } = req.user;
    const contact = await contactService.updateContact(req.params.id, organizationId, req.body);

    await publishContactUpdated(organizationId, {
      contactId: req.params.id,
      organizationId,
      changes: Object.keys(req.body),
    });

    logger.info('Contact updated', { contactId: req.params.id });
    return success(res, contact, 'Contact updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id — Delete a contact.
 */
async function deleteContact(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await contactService.deleteContact(req.params.id, organizationId);

    await publishContactDeleted(organizationId, {
      contactId: req.params.id,
      organizationId,
    });

    logger.info('Contact deleted', { contactId: req.params.id });
    return success(res, result, 'Contact deleted successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/assign — Assign contact to a user.
 */
async function assignContact(req, res, next) {
  try {
    const { organizationId } = req.user;
    const contact = await contactService.assignContact(
      req.params.id,
      organizationId,
      req.body.assignedUserId,
    );
    logger.info('Contact assigned', { contactId: req.params.id, assignedTo: req.body.assignedUserId });
    return success(res, contact, 'Contact assigned successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/tags — Bulk tag a contact.
 */
async function bulkTag(req, res, next) {
  try {
    const { organizationId } = req.user;
    const contact = await contactService.bulkTag(req.params.id, organizationId, req.body.tagIds);
    logger.info('Contact tags updated', { contactId: req.params.id });
    return success(res, contact, 'Contact tags updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /import — Import contacts from CSV.
 */
async function importContacts(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;

    if (!req.file) {
      return next(new (require('../../../../shared').ValidationError)('CSV file is required'));
    }

    const result = await importService.importFromCSV(
      req.file.buffer,
      req.file.originalname,
      organizationId,
      userId,
    );

    await publishContactsImported(organizationId, {
      importJobId: result.id,
      organizationId,
      userId,
      successCount: result.successCount,
      failedCount: result.failedCount,
      duplicateCount: result.duplicateCount,
    });

    logger.info('Contacts imported', { importJobId: result.id });
    return success(res, result, 'Contacts imported successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /export — Export contacts as CSV.
 */
async function exportContacts(req, res, next) {
  try {
    const { organizationId } = req.user;

    const contacts = await Contact.findAll({
      where: { organizationId },
      include: [
        {
          model: Tag,
          as: 'tags',
          attributes: ['name'],
          through: { attributes: [] },
        },
      ],
      order: [['createdAt', 'DESC']],
      raw: false,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="contacts_${organizationId}_${Date.now()}.csv"`);

    const csvStream = format({ headers: true });
    csvStream.pipe(res);

    for (const contact of contacts) {
      const row = {
        first_name: contact.firstName,
        last_name: contact.lastName || '',
        phone_number: contact.phoneNumber,
        email: contact.email || '',
        tags: contact.tags ? contact.tags.map((t) => t.name).join(';') : '',
        assigned_user_id: contact.assignedUserId || '',
        created_at: contact.createdAt?.toISOString() || '',
      };

      // Merge custom fields
      if (contact.customFields && typeof contact.customFields === 'object') {
        for (const [key, value] of Object.entries(contact.customFields)) {
          row[`custom_${key}`] = value;
        }
      }

      csvStream.write(row);
    }

    csvStream.end();
    logger.info('Contacts exported', { organizationId, count: contacts.length });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createContact,
  listContacts,
  getContact,
  updateContact,
  deleteContact,
  assignContact,
  bulkTag,
  importContacts,
  exportContacts,
};
