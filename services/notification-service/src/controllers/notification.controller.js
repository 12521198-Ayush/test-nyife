'use strict';

const { createLogger, response, NotFoundError, ValidationError } = require('../../../../shared');
const notificationService = require('../services/notification.service');

const logger = createLogger('notification-service:controller');

/**
 * GET / — List paginated notifications for user.
 */
async function list(req, res, next) {
  try {
    const { id: userId } = req.user;
    const { page, limit, isRead, category } = req.query;

    const { notifications, total } = await notificationService.getNotifications(
      userId,
      { isRead, category },
      page || 1,
      limit || 20,
    );

    return response.paginated(res, notifications, total, page || 1, limit || 20, 'Notifications retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /unread-count — Return unread notification count.
 */
async function getUnreadCount(req, res, next) {
  try {
    const { id: userId } = req.user;

    const count = await notificationService.getUnreadCount(userId);

    return response.success(res, { count }, 'Unread count retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/read — Mark a single notification as read.
 */
async function markRead(req, res, next) {
  try {
    const { id: userId } = req.user;
    const { id: notificationId } = req.params;

    const notification = await notificationService.markRead(notificationId, userId);

    return response.success(res, notification, 'Notification marked as read');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /mark-all-read — Mark all user notifications as read.
 */
async function markAllRead(req, res, next) {
  try {
    const { id: userId } = req.user;

    const affectedCount = await notificationService.markAllRead(userId);

    return response.success(res, { affectedCount }, 'All notifications marked as read');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /:id — Delete a single notification.
 */
async function remove(req, res, next) {
  try {
    const { id: userId } = req.user;
    const { id: notificationId } = req.params;

    await notificationService.deleteNotification(notificationId, userId);

    return response.success(res, null, 'Notification deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /clear-all — Delete all notifications for user.
 */
async function clearAll(req, res, next) {
  try {
    const { id: userId } = req.user;

    const deletedCount = await notificationService.clearAll(userId);

    return response.success(res, { deletedCount }, 'All notifications cleared');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /preferences — Get or create default preferences.
 */
async function getPreferences(req, res, next) {
  try {
    const { id: userId } = req.user;

    const preferences = await notificationService.getPreferences(userId);

    return response.success(res, preferences, 'Preferences retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /preferences — Update notification preferences.
 */
async function updatePreferences(req, res, next) {
  try {
    const { id: userId } = req.user;

    const preferences = await notificationService.updatePreferences(userId, req.body);

    return response.success(res, preferences, 'Preferences updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  getUnreadCount,
  markRead,
  markAllRead,
  remove,
  clearAll,
  getPreferences,
  updatePreferences,
};
