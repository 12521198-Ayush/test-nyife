'use strict';

const { Router } = require('express');
const multer = require('multer');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const contactController = require('../controllers/contact.controller');
const {
  createContactSchema,
  updateContactSchema,
  assignContactSchema,
  bulkTagSchema,
  listContactsQuerySchema,
  idParamSchema,
} = require('../utils/validators');

const router = Router();

// Multer config for CSV upload (in-memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
    if (allowedMimes.includes(file.mimetype) || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

// All contact routes require authentication
router.use(extractUser);

// ─── Import / Export ────────────────────────────────────────────────────────
router.post(
  '/import',
  upload.single('file'),
  contactController.importContacts,
);

router.get(
  '/export',
  contactController.exportContacts,
);

// ─── Contact CRUD ───────────────────────────────────────────────────────────
router.post(
  '/',
  validate(createContactSchema),
  contactController.createContact,
);

router.get(
  '/',
  validate(listContactsQuerySchema, 'query'),
  contactController.listContacts,
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  contactController.getContact,
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateContactSchema),
  contactController.updateContact,
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  contactController.deleteContact,
);

// ─── Contact actions ────────────────────────────────────────────────────────
router.put(
  '/:id/assign',
  validate(idParamSchema, 'params'),
  validate(assignContactSchema),
  contactController.assignContact,
);

router.put(
  '/:id/tags',
  validate(idParamSchema, 'params'),
  validate(bulkTagSchema),
  contactController.bulkTag,
);

module.exports = router;
