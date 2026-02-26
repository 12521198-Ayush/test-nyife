'use strict';

const { Op } = require('sequelize');
const {
  createLogger,
  NotFoundError,
  encrypt,
  decrypt,
} = require('../../../../shared');
const db = require('../models');
const { getRedisClient } = require('../config/redis');
const auditLogService = require('./auditLog.service');

const logger = createLogger('admin-service:settings');

const { Setting } = db;

const REDIS_PUBLIC_SETTINGS_KEY = 'public_settings';
const REDIS_PUBLIC_SETTINGS_TTL = 300; // 5 minutes

/**
 * Cast a setting value to its proper JS type.
 */
function castValue(value, type) {
  if (value === null || value === undefined) return value;
  switch (type) {
    case 'number':
      return Number(value);
    case 'boolean':
      return value === 'true' || value === true;
    case 'json':
      try { return JSON.parse(value); } catch { return value; }
    case 'encrypted':
      return decrypt(value);
    default:
      return value;
  }
}

/**
 * Prepare a value for storage.
 */
function prepareValue(value, type) {
  if (value === null || value === undefined) return null;
  switch (type) {
    case 'json':
      return typeof value === 'string' ? value : JSON.stringify(value);
    case 'encrypted':
      return encrypt(String(value));
    case 'boolean':
      return String(value);
    case 'number':
      return String(value);
    default:
      return String(value);
  }
}

/**
 * Get all settings grouped by category.
 */
async function getAll() {
  const settings = await Setting.findAll({ order: [['category', 'ASC'], ['key', 'ASC']] });

  const grouped = {};
  for (const s of settings) {
    if (!grouped[s.category]) grouped[s.category] = [];
    grouped[s.category].push({
      id: s.id,
      key: s.key,
      value: castValue(s.value, s.type),
      type: s.type,
      description: s.description,
      isPublic: s.isPublic,
    });
  }

  return grouped;
}

/**
 * Get settings by category.
 */
async function getByCategory(category) {
  const settings = await Setting.findAll({
    where: { category },
    order: [['key', 'ASC']],
  });

  return settings.map((s) => ({
    id: s.id,
    key: s.key,
    value: castValue(s.value, s.type),
    type: s.type,
    description: s.description,
    isPublic: s.isPublic,
  }));
}

/**
 * Bulk update settings in a category.
 */
async function updateCategory(category, settingsArr, adminId, req) {
  const existing = await Setting.findAll({ where: { category } });
  const existingMap = {};
  for (const s of existing) {
    existingMap[s.key] = s;
  }

  const results = [];
  const auditDetails = [];

  for (const { key, value } of settingsArr) {
    const current = existingMap[key];

    if (current) {
      const oldValue = castValue(current.value, current.type);
      const newStoredValue = prepareValue(value, current.type);

      auditDetails.push({
        key,
        before: current.type === 'encrypted' ? '***' : oldValue,
        after: current.type === 'encrypted' ? '***' : value,
      });

      await current.update({ value: newStoredValue });
      results.push({ key, status: 'updated' });
    } else {
      // New setting — default to string type
      await Setting.create({
        category,
        key,
        value: prepareValue(value, 'string'),
        type: 'string',
      });
      results.push({ key, status: 'created' });
      auditDetails.push({ key, before: null, after: value });
    }
  }

  // Invalidate public settings cache
  const redis = getRedisClient();
  await redis.del(REDIS_PUBLIC_SETTINGS_KEY);

  // Audit log
  if (adminId) {
    await auditLogService.create(
      adminId,
      'setting.changed',
      'setting',
      category,
      { changes: auditDetails },
      req,
    );
  }

  logger.info('Settings updated', { category, count: results.length });

  return results;
}

/**
 * Get public settings (cached in Redis).
 */
async function getPublicSettings() {
  const redis = getRedisClient();

  // Try cache first
  const cached = await redis.get(REDIS_PUBLIC_SETTINGS_KEY);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      // Cache corrupted, continue to fetch from DB
    }
  }

  const settings = await Setting.findAll({
    where: { isPublic: true },
    order: [['category', 'ASC'], ['key', 'ASC']],
  });

  const grouped = {};
  for (const s of settings) {
    if (!grouped[s.category]) grouped[s.category] = {};
    grouped[s.category][s.key] = castValue(s.value, s.type);
  }

  // Cache for 5 minutes
  await redis.set(REDIS_PUBLIC_SETTINGS_KEY, JSON.stringify(grouped), 'EX', REDIS_PUBLIC_SETTINGS_TTL);

  return grouped;
}

/**
 * Get a single setting value.
 */
async function getValue(category, key) {
  const setting = await Setting.findOne({ where: { category, key } });

  if (!setting) {
    return null;
  }

  return castValue(setting.value, setting.type);
}

module.exports = {
  getAll,
  getByCategory,
  updateCategory,
  getPublicSettings,
  getValue,
};
