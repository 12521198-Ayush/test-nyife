'use strict';

const { Router } = require('express');
const multer = require('multer');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const profileController = require('../controllers/profile.controller');
const { updateProfileSchema, idParamSchema } = require('../utils/validators');

const router = Router();

// Multer config for profile photo upload (in-memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'));
    }
  },
});

// All profile routes require authentication
router.use(extractUser);

// ─── Business Profile ───────────────────────────────────────────────────────
router.get(
  '/:id/profile',
  validate(idParamSchema, 'params'),
  profileController.getProfile,
);

router.put(
  '/:id/profile',
  validate(idParamSchema, 'params'),
  validate(updateProfileSchema),
  profileController.updateProfile,
);

router.post(
  '/:id/profile/photo',
  validate(idParamSchema, 'params'),
  upload.single('photo'),
  profileController.uploadProfilePhoto,
);

module.exports = router;
