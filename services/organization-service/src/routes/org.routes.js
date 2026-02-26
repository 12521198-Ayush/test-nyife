'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createOrgSchema,
  updateOrgSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} = require('../utils/validators');
const orgController = require('../controllers/org.controller');

const router = Router();

// All routes require authenticated user
router.use(extractUser);

// Organization CRUD
router.post('/', validate(createOrgSchema), orgController.create);
router.get('/', orgController.list);
router.get('/:id', orgController.get);
router.put('/:id', validate(updateOrgSchema), orgController.update);
router.delete('/:id', orgController.remove);

// Member management
router.post('/:id/members', validate(addMemberSchema), orgController.addMember);
router.get('/:id/members', orgController.listMembers);
router.put('/:id/members/:memberId', validate(updateMemberRoleSchema), orgController.updateMemberRole);
router.delete('/:id/members/:memberId', orgController.removeMember);

module.exports = router;
