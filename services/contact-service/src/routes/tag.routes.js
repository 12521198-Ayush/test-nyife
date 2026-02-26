'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const tagController = require('../controllers/tag.controller');
const {
  createTagSchema,
  updateTagSchema,
  idParamSchema,
  paginationQuerySchema,
} = require('../utils/validators');

const router = Router();

// All tag routes require authentication
router.use(extractUser);

router.get(
  '/',
  validate(paginationQuerySchema, 'query'),
  tagController.listTags,
);

router.post(
  '/',
  validate(createTagSchema),
  tagController.createTag,
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateTagSchema),
  tagController.updateTag,
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  tagController.deleteTag,
);

module.exports = router;
