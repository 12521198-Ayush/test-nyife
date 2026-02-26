'use strict';

const { Router } = require('express');
const translationController = require('../controllers/translation.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const {
  validate,
  createTranslationKeySchema,
  updateTranslationKeySchema,
  bulkUpdateTranslationsSchema,
} = require('../utils/validators');

const router = Router();

// All routes require admin auth + settings.manage
router.use(adminAuth, checkPermission('settings.manage'));

// Export all
router.get('/export', translationController.exportAll);

// Translation keys CRUD
router.get('/keys', translationController.listKeys);
router.post('/keys', validate(createTranslationKeySchema), translationController.createKey);
router.put('/keys/:id', validate(updateTranslationKeySchema), translationController.updateKey);
router.delete('/keys/:id', translationController.deleteKey);

// Translations by locale
router.get('/:locale', translationController.getByLocale);
router.put('/:locale', validate(bulkUpdateTranslationsSchema), translationController.updateByLocale);

module.exports = router;
