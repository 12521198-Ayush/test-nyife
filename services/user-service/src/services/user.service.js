'use strict';

const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { NotFoundError, createLogger, kafka: kafkaTopics } = require('../../../../shared');
const { publishEvent } = require('../kafka/producers');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('user-service:user-service');

/**
 * Get user profile by userId. Creates a default profile if none exists.
 */
async function getProfile(db, userId) {
  let profile = await db.UserProfile.findOne({
    where: { userId },
    include: [{ model: db.UserSetting, as: 'settings' }],
  });

  if (!profile) {
    profile = await db.UserProfile.create({ userId });
    await db.UserSetting.create({ userId });
    profile = await db.UserProfile.findOne({
      where: { userId },
      include: [{ model: db.UserSetting, as: 'settings' }],
    });
    logger.info('Default profile created', { userId });
  }

  return profile;
}

/**
 * Create or update a user profile.
 */
async function createOrUpdateProfile(db, userId, data) {
  let profile = await db.UserProfile.findOne({ where: { userId } });

  if (profile) {
    await profile.update(data);
  } else {
    profile = await db.UserProfile.create({ userId, ...data });
    await db.UserSetting.create({ userId });
    logger.info('Profile created', { userId });
  }

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`user:profile:${userId}`);

  // Publish event
  await publishEvent(kafkaTopics.USER_PROFILE_UPDATED, userId, {
    userId,
    updatedFields: Object.keys(data),
  });

  return db.UserProfile.findOne({
    where: { userId },
    include: [{ model: db.UserSetting, as: 'settings' }],
  });
}

/**
 * Update user avatar.
 */
async function updateAvatar(db, userId, file) {
  const profile = await db.UserProfile.findOne({ where: { userId } });

  if (!profile) {
    throw new NotFoundError('User profile not found');
  }

  // Delete old avatar if exists
  if (profile.avatarUrl) {
    const oldPath = path.join(process.cwd(), profile.avatarUrl);
    if (fs.existsSync(oldPath)) {
      fs.unlinkSync(oldPath);
      logger.info('Old avatar deleted', { userId, path: oldPath });
    }
  }

  const avatarUrl = `uploads/avatars/${file.filename}`;
  await profile.update({ avatarUrl });

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`user:profile:${userId}`);

  logger.info('Avatar updated', { userId, avatarUrl });

  return profile.reload();
}

/**
 * Get user settings.
 */
async function getSettings(db, userId) {
  let settings = await db.UserSetting.findOne({ where: { userId } });

  if (!settings) {
    // Ensure profile exists, then create settings
    let profile = await db.UserProfile.findOne({ where: { userId } });
    if (!profile) {
      profile = await db.UserProfile.create({ userId });
    }
    settings = await db.UserSetting.create({ userId });
    logger.info('Default settings created', { userId });
  }

  return settings;
}

/**
 * Update user settings.
 */
async function updateSettings(db, userId, data) {
  let settings = await db.UserSetting.findOne({ where: { userId } });

  if (!settings) {
    let profile = await db.UserProfile.findOne({ where: { userId } });
    if (!profile) {
      profile = await db.UserProfile.create({ userId });
    }
    settings = await db.UserSetting.create({ userId, ...data });
  } else {
    // Merge notification preferences
    if (data.notificationPreferences) {
      data.notificationPreferences = {
        ...settings.notificationPreferences,
        ...data.notificationPreferences,
      };
    }
    await settings.update(data);
  }

  // Invalidate cache
  const redis = getRedisClient();
  await redis.del(`user:settings:${userId}`);

  logger.info('Settings updated', { userId });

  return settings.reload();
}

module.exports = {
  getProfile,
  createOrUpdateProfile,
  updateAvatar,
  getSettings,
  updateSettings,
};
