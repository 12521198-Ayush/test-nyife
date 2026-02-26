'use strict';

const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { createLogger, success, created } = require('../../../../shared');
const userService = require('../services/user.service');
const db = require('../models');

const logger = createLogger('user-service:user-controller');

// ─── Multer storage for avatars ────────────────────────────────────────────
const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    const uploadDir = path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads', 'avatars');
    const fs = require('fs');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const avatarUpload = multer({
  storage,
  limits: {
    fileSize: Number(process.env.MAX_AVATAR_SIZE) || 5 * 1024 * 1024, // 5 MB
  },
  fileFilter(_req, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, GIF, and WebP images are allowed'));
    }
  },
});

/**
 * GET /profile – Get current user's profile.
 */
async function getProfile(req, res, next) {
  try {
    const profile = await userService.getProfile(db, req.user.id);
    return success(res, profile, 'Profile retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /profile – Update current user's profile.
 */
async function updateProfile(req, res, next) {
  try {
    const profile = await userService.createOrUpdateProfile(db, req.user.id, req.body);
    return success(res, profile, 'Profile updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /profile/avatar – Upload user avatar.
 */
function uploadAvatar(req, res, next) {
  avatarUpload.single('avatar')(req, res, async (err) => {
    if (err) {
      return next(err);
    }

    if (!req.file) {
      const { ValidationError } = require('../../../../shared');
      return next(new ValidationError('No avatar file provided'));
    }

    try {
      const profile = await userService.updateAvatar(db, req.user.id, req.file);
      return success(res, profile, 'Avatar uploaded');
    } catch (uploadErr) {
      return next(uploadErr);
    }
  });
}

/**
 * GET /settings – Get current user's settings.
 */
async function getSettings(req, res, next) {
  try {
    const settings = await userService.getSettings(db, req.user.id);
    return success(res, settings, 'Settings retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /settings – Update current user's settings.
 */
async function updateSettings(req, res, next) {
  try {
    const settings = await userService.updateSettings(db, req.user.id, req.body);
    return success(res, settings, 'Settings updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  uploadAvatar,
  getSettings,
  updateSettings,
};
