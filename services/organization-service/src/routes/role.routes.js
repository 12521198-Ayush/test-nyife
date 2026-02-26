'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { createRoleSchema, updateRoleSchema } = require('../utils/validators');
const roleController = require('../controllers/role.controller');

const router = Router();

// All routes require authenticated user
router.use(extractUser);

router.get('/', roleController.list);
router.get('/:id', roleController.get);
router.post('/', validate(createRoleSchema), roleController.create);
router.put('/:id', validate(updateRoleSchema), roleController.update);
router.delete('/:id', roleController.remove);

module.exports = router;
