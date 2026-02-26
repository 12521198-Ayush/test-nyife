'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const groupController = require('../controllers/group.controller');
const {
  createGroupSchema,
  updateGroupSchema,
  addMembersSchema,
  idParamSchema,
  groupMemberParamSchema,
  paginationQuerySchema,
} = require('../utils/validators');

const router = Router();

// All group routes require authentication
router.use(extractUser);

router.get(
  '/',
  validate(paginationQuerySchema, 'query'),
  groupController.listGroups,
);

router.post(
  '/',
  validate(createGroupSchema),
  groupController.createGroup,
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  groupController.getGroup,
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateGroupSchema),
  groupController.updateGroup,
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  groupController.deleteGroup,
);

// ─── Group Members ──────────────────────────────────────────────────────────
router.post(
  '/:id/members',
  validate(idParamSchema, 'params'),
  validate(addMembersSchema),
  groupController.addMembers,
);

router.delete(
  '/:id/members/:contactId',
  validate(groupMemberParamSchema, 'params'),
  groupController.removeMember,
);

module.exports = router;
