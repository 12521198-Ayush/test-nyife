'use strict';

const { Router } = require('express');
const userController = require('../controllers/user.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const {
  validate,
  listUsersSchema,
  suspendUserSchema,
  impersonateUserSchema,
} = require('../utils/validators');

const router = Router();

// All routes require admin auth
router.use(adminAuth);

router.get('/', checkPermission('users.manage'), validate(listUsersSchema, 'query'), userController.listUsers);
router.get('/:id', checkPermission('users.manage'), userController.getUserDetail);
router.put('/:id/suspend', checkPermission('users.manage'), validate(suspendUserSchema), userController.suspendUser);
router.put('/:id/activate', checkPermission('users.manage'), userController.activateUser);
router.delete('/:id', checkPermission('users.manage'), userController.deleteUser);
router.post('/:id/impersonate', checkPermission('impersonate'), validate(impersonateUserSchema), userController.impersonateUser);

module.exports = router;
