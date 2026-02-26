'use strict';

const { Op } = require('sequelize');
const { createLogger, NotFoundError } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('notification-service:notification');

let io = null;

/**
 * Set Socket.IO instance for emitting real-time events.
 */
function setSocketIO(socketIO) {
  io = socketIO;
}

/**
 * Create a new in-app notification.
 */
async function createNotification(userId, { type, category, title, content, metadata, organizationId }) {
  const db = require('../models');
  const { Notification, NotificationPreference } = db;

  // Check user preferences — is inApp enabled for this category?
  const prefs = await NotificationPreference.findOne({ where: { userId } });

  if (prefs) {
    // Global inApp toggle
    if (!prefs.inAppEnabled) {
      logger.info('In-app notifications disabled for user', { userId });
      return null;
    }

    // Category-level toggle
    const catPrefs = prefs.categories?.[category];
    if (catPrefs && catPrefs.inApp === false) {
      logger.info('In-app notification disabled for category', { userId, category });
      return null;
    }
  }

  const notification = await Notification.create({
    userId,
    type: type || 'info',
    category: category || 'system',
    title,
    content,
    metadata: metadata || null,
    organizationId: organizationId || null,
  });

  logger.info('Notification created', { notificationId: notification.id, userId, category });

  // Emit real-time event via Socket.IO
  if (io) {
    io.to(`user:${userId}`).emit('new_notification', notification.toJSON());

    // Also emit updated unread count
    const count = await getUnreadCount(userId, true);
    io.to(`user:${userId}`).emit('unread_count', count);
  }

  // Invalidate unread count cache
  await invalidateUnreadCache(userId);

  return notification;
}

/**
 * Get paginated notifications for a user.
 */
async function getNotifications(userId, filters = {}, page = 1, limit = 20) {
  const db = require('../models');
  const { Notification } = db;

  const where = { userId };

  if (filters.isRead !== null && filters.isRead !== undefined) {
    where.isRead = filters.isRead === 'true' || filters.isRead === true;
  }

  if (filters.category) {
    where.category = filters.category;
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await Notification.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { notifications: rows, total: count };
}

/**
 * Get unread notification count, using Redis cache.
 */
async function getUnreadCount(userId, skipCache = false) {
  const db = require('../models');
  const { Notification } = db;
  const redis = getRedisClient();
  const cacheKey = `unread:${userId}`;

  if (!skipCache) {
    try {
      const cached = await redis.get(cacheKey);
      if (cached !== null) {
        return Number(cached);
      }
    } catch (err) {
      logger.warn('Redis cache read failed', { error: err.message });
    }
  }

  const count = await Notification.count({
    where: { userId, isRead: false },
  });

  try {
    await redis.set(cacheKey, String(count), 'EX', 60);
  } catch (err) {
    logger.warn('Redis cache write failed', { error: err.message });
  }

  return count;
}

/**
 * Mark a single notification as read.
 */
async function markRead(notificationId, userId) {
  const db = require('../models');
  const { Notification } = db;

  const notification = await Notification.findOne({
    where: { id: notificationId, userId },
  });

  if (!notification) {
    throw new NotFoundError('Notification not found');
  }

  notification.isRead = true;
  notification.readAt = new Date();
  await notification.save();

  await invalidateUnreadCache(userId);

  return notification;
}

/**
 * Mark all notifications as read for a user.
 */
async function markAllRead(userId) {
  const db = require('../models');
  const { Notification } = db;

  const [affectedCount] = await Notification.update(
    { isRead: true, readAt: new Date() },
    { where: { userId, isRead: false } },
  );

  await invalidateUnreadCache(userId);

  logger.info('Marked all notifications as read', { userId, affectedCount });

  return affectedCount;
}

/**
 * Delete a single notification.
 */
async function deleteNotification(notificationId, userId) {
  const db = require('../models');
  const { Notification } = db;

  const notification = await Notification.findOne({
    where: { id: notificationId, userId },
  });

  if (!notification) {
    throw new NotFoundError('Notification not found');
  }

  await notification.destroy();
  await invalidateUnreadCache(userId);

  logger.info('Notification deleted', { notificationId, userId });
}

/**
 * Clear all notifications for a user.
 */
async function clearAll(userId) {
  const db = require('../models');
  const { Notification } = db;

  const deletedCount = await Notification.destroy({
    where: { userId },
  });

  await invalidateUnreadCache(userId);

  logger.info('All notifications cleared', { userId, deletedCount });

  return deletedCount;
}

/**
 * Get or create default notification preferences.
 */
async function getPreferences(userId) {
  const db = require('../models');
  const { NotificationPreference } = db;

  const [preference] = await NotificationPreference.findOrCreate({
    where: { userId },
    defaults: {
      userId,
      emailEnabled: true,
      inAppEnabled: true,
      categories: NotificationPreference.DEFAULT_CATEGORIES,
      quietHoursEnabled: false,
      timezone: 'UTC',
    },
  });

  return preference;
}

/**
 * Update notification preferences.
 */
async function updatePreferences(userId, data) {
  const db = require('../models');
  const { NotificationPreference } = db;

  // Ensure preferences exist
  await getPreferences(userId);

  await NotificationPreference.update(data, {
    where: { userId },
  });

  const updated = await NotificationPreference.findOne({ where: { userId } });

  logger.info('Notification preferences updated', { userId });

  return updated;
}

/**
 * Invalidate the unread count cache for a user.
 */
async function invalidateUnreadCache(userId) {
  try {
    const redis = getRedisClient();
    await redis.del(`unread:${userId}`);
  } catch (err) {
    logger.warn('Failed to invalidate unread cache', { userId, error: err.message });
  }
}

module.exports = {
  setSocketIO,
  createNotification,
  getNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  deleteNotification,
  clearAll,
  getPreferences,
  updatePreferences,
};
