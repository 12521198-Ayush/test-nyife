'use strict';

const { Readable } = require('stream');
const csvParser = require('csv-parser');
const { v4: uuidv4 } = require('uuid');
const { parsePhoneNumber } = require('libphonenumber-js');
const {
  createLogger,
  ValidationError,
} = require('../../../../shared');
const db = require('../models');
const contactService = require('./contact.service');

const logger = createLogger('contact-service:import-service');

const { Contact, ImportJob, sequelize } = db;

/**
 * Parse CSV buffer and import contacts.
 *
 * Expected CSV columns: first_name, last_name, phone_number, email, [custom fields...]
 *
 * @param {Buffer} fileBuffer - CSV file buffer from multer
 * @param {string} fileName - Original file name
 * @param {string} organizationId - Organization ID
 * @param {string} userId - Importing user's ID
 * @returns {Object} Import job result
 */
async function importFromCSV(fileBuffer, fileName, organizationId, userId) {
  // Create import job record
  const importJob = await ImportJob.create({
    id: uuidv4(),
    organizationId,
    userId,
    fileName,
    status: 'processing',
  });

  try {
    // Check plan limits
    await contactService.checkPlanLimit(organizationId);

    // Parse CSV
    const rows = await parseCSV(fileBuffer);

    if (rows.length === 0) {
      await importJob.update({
        status: 'failed',
        errors: [{ message: 'CSV file is empty or has no valid rows' }],
      });
      throw new ValidationError('CSV file is empty or has no valid rows');
    }

    await importJob.update({ totalRows: rows.length });

    let successCount = 0;
    let failedCount = 0;
    let duplicateCount = 0;
    const errors = [];

    // Process each row
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // +2 for header row and 1-indexing

      try {
        // Validate required fields
        if (!row.first_name && !row.firstName) {
          errors.push({ row: rowNum, message: 'Missing first_name' });
          failedCount++;
          continue;
        }

        const rawPhone = row.phone_number || row.phoneNumber || row.phone || '';
        if (!rawPhone) {
          errors.push({ row: rowNum, message: 'Missing phone_number' });
          failedCount++;
          continue;
        }

        // Validate and normalize phone number
        let phoneNumber;
        try {
          const parsed = parsePhoneNumber(rawPhone);
          if (parsed && parsed.isValid()) {
            phoneNumber = parsed.format('E.164');
          } else {
            const parsedWithCountry = parsePhoneNumber(rawPhone, 'US');
            if (parsedWithCountry && parsedWithCountry.isValid()) {
              phoneNumber = parsedWithCountry.format('E.164');
            } else {
              errors.push({ row: rowNum, message: `Invalid phone number: ${rawPhone}` });
              failedCount++;
              continue;
            }
          }
        } catch {
          errors.push({ row: rowNum, message: `Invalid phone number: ${rawPhone}` });
          failedCount++;
          continue;
        }

        // Check for duplicate within organization
        const existing = await Contact.findOne({
          where: { organizationId, phoneNumber },
          paranoid: false,
        });

        if (existing) {
          duplicateCount++;
          continue;
        }

        // Build custom fields from extra columns
        const knownColumns = [
          'first_name', 'firstname', 'last_name', 'lastname',
          'phone_number', 'phonenumber', 'phone', 'email',
        ];
        const customFields = {};
        for (const [key, value] of Object.entries(row)) {
          if (!knownColumns.includes(key.toLowerCase()) && value) {
            customFields[key] = value;
          }
        }

        // Create contact
        await Contact.create({
          id: uuidv4(),
          organizationId,
          firstName: row.first_name || row.firstName,
          lastName: row.last_name || row.lastName || null,
          phoneNumber,
          email: row.email || null,
          customFields: Object.keys(customFields).length ? customFields : {},
        });

        successCount++;
      } catch (err) {
        if (err.name === 'SequelizeUniqueConstraintError') {
          duplicateCount++;
        } else {
          errors.push({ row: rowNum, message: err.message });
          failedCount++;
        }
      }
    }

    // Update import job
    await importJob.update({
      successCount,
      failedCount,
      duplicateCount,
      status: 'completed',
      errors: errors.length ? errors : null,
    });

    logger.info('CSV import completed', {
      importJobId: importJob.id,
      totalRows: rows.length,
      successCount,
      failedCount,
      duplicateCount,
    });

    return importJob.reload();
  } catch (err) {
    if (!(err instanceof ValidationError)) {
      await importJob.update({
        status: 'failed',
        errors: [{ message: err.message }],
      });
    }
    throw err;
  }
}

/**
 * Parse a CSV buffer into an array of row objects.
 */
function parseCSV(buffer) {
  return new Promise((resolve, reject) => {
    const results = [];
    const stream = Readable.from(buffer.toString('utf8'));

    stream
      .pipe(csvParser({
        mapHeaders: ({ header }) => header.trim().toLowerCase().replace(/\s+/g, '_'),
      }))
      .on('data', (row) => {
        results.push(row);
      })
      .on('end', () => {
        resolve(results);
      })
      .on('error', (err) => {
        reject(err);
      });
  });
}

module.exports = {
  importFromCSV,
};
