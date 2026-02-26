'use strict';

const { Op } = require('sequelize');
const {
  createLogger,
  NotFoundError,
  ConflictError,
} = require('../../../../shared');
const db = require('../models');

const logger = createLogger('admin-service:translation');

const { TranslationKey, TranslationValue } = db;

/**
 * List all translation keys with optional filtering.
 */
async function listKeys({ page = 1, limit = 50, namespace, search }) {
  const where = {};

  if (namespace) {
    where.namespace = namespace;
  }

  if (search) {
    where[Op.or] = [
      { key: { [Op.like]: `%${search}%` } },
      { description: { [Op.like]: `%${search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await TranslationKey.findAndCountAll({
    where,
    include: [{ model: TranslationValue, as: 'values' }],
    order: [['key', 'ASC']],
    limit,
    offset,
  });

  return { data: rows, total: count };
}

/**
 * Create a translation key.
 */
async function createKey(data) {
  const existing = await TranslationKey.findOne({ where: { key: data.key } });
  if (existing) {
    throw new ConflictError(`Translation key '${data.key}' already exists`);
  }

  const key = await TranslationKey.create({
    key: data.key,
    namespace: data.namespace || 'common',
    description: data.description || null,
  });

  logger.info('Translation key created', { id: key.id, key: key.key });

  return key;
}

/**
 * Update a translation key.
 */
async function updateKey(id, data) {
  const key = await TranslationKey.findByPk(id);
  if (!key) {
    throw new NotFoundError('Translation key not found');
  }

  // Check for duplicate key name
  if (data.key && data.key !== key.key) {
    const existing = await TranslationKey.findOne({ where: { key: data.key } });
    if (existing) {
      throw new ConflictError(`Translation key '${data.key}' already exists`);
    }
  }

  if (data.key !== undefined) key.key = data.key;
  if (data.namespace !== undefined) key.namespace = data.namespace;
  if (data.description !== undefined) key.description = data.description;

  await key.save();

  logger.info('Translation key updated', { id: key.id, key: key.key });

  return key;
}

/**
 * Delete a translation key (and its values via CASCADE).
 */
async function deleteKey(id) {
  const key = await TranslationKey.findByPk(id);
  if (!key) {
    throw new NotFoundError('Translation key not found');
  }

  // Delete all associated values first
  await TranslationValue.destroy({ where: { translationKeyId: id } });
  await key.destroy();

  logger.info('Translation key deleted', { id, key: key.key });
}

/**
 * Get all translations for a given locale.
 */
async function getByLocale(locale) {
  const values = await TranslationValue.findAll({
    where: { locale },
    include: [
      {
        model: TranslationKey,
        as: 'translationKey',
        attributes: ['key', 'namespace'],
      },
    ],
  });

  // Build a flat key→value map grouped by namespace
  const result = {};
  for (const v of values) {
    const ns = v.translationKey.namespace;
    if (!result[ns]) result[ns] = {};
    result[ns][v.translationKey.key] = v.value;
  }

  return result;
}

/**
 * Bulk update translations for a locale.
 */
async function updateByLocale(locale, translations) {
  const results = [];

  for (const { key: keyStr, value, isVerified } of translations) {
    // Find the translation key
    const translationKey = await TranslationKey.findOne({ where: { key: keyStr } });
    if (!translationKey) {
      results.push({ key: keyStr, status: 'key_not_found' });
      continue;
    }

    // Upsert the translation value
    const [translationValue, created] = await TranslationValue.findOrCreate({
      where: {
        translationKeyId: translationKey.id,
        locale,
      },
      defaults: {
        value,
        isVerified: isVerified || false,
      },
    });

    if (!created) {
      translationValue.value = value;
      if (isVerified !== undefined) translationValue.isVerified = isVerified;
      await translationValue.save();
    }

    results.push({ key: keyStr, status: created ? 'created' : 'updated' });
  }

  logger.info('Translations bulk updated', { locale, count: results.length });

  return results;
}

/**
 * Export all translations (all locales, all keys).
 */
async function exportAll() {
  const keys = await TranslationKey.findAll({
    include: [{ model: TranslationValue, as: 'values' }],
    order: [['key', 'ASC']],
  });

  const result = {};
  for (const k of keys) {
    result[k.key] = {
      namespace: k.namespace,
      description: k.description,
      translations: {},
    };
    for (const v of k.values) {
      result[k.key].translations[v.locale] = {
        value: v.value,
        isVerified: v.isVerified,
      };
    }
  }

  return result;
}

module.exports = {
  listKeys,
  createKey,
  updateKey,
  deleteKey,
  getByLocale,
  updateByLocale,
  exportAll,
};
