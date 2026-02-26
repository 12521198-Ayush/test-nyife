'use strict';

const { Router } = require('express');
const multer = require('multer');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  submitTemplateSchema,
  duplicateTemplateSchema,
} = require('../utils/validators');
const templateController = require('../controllers/template.controller');

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 16 * 1024 * 1024 } });

// All routes require authenticated user
router.use(extractUser);

// GET /  — list templates with filters
router.get(
  '/',
  validate(listTemplatesSchema, 'query'),
  templateController.list,
);

// POST /  — create template
router.post(
  '/',
  validate(createTemplateSchema),
  templateController.create,
);

// POST /sync  — sync all templates from Meta
router.post('/sync', templateController.syncFromMeta);

// POST /upload-media — upload media for template header
router.post(
  '/upload-media',
  upload.single('file'),
  templateController.uploadMedia,
);

// GET /:id  — get template by id
router.get('/:id', templateController.getById);

// PUT /:id  — update template
router.put(
  '/:id',
  validate(updateTemplateSchema),
  templateController.update,
);

// DELETE /:id  — soft delete template
router.delete('/:id', templateController.remove);

// POST /:id/submit  — submit template to Meta
router.post('/:id/submit', templateController.submitToMeta);

// POST /:id/duplicate  — duplicate template
router.post('/:id/duplicate', templateController.duplicate);

module.exports = router;
