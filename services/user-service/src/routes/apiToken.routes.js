'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { createApiTokenSchema } = require('../utils/validators');
const apiTokenController = require('../controllers/apiToken.controller');

const router = Router();

// Verify endpoint — used by gateway, no user extraction needed
router.get('/verify', apiTokenController.verifyToken);

// All other routes require authenticated user
router.use(extractUser);

router.get('/', apiTokenController.listTokens);
router.post('/', validate(createApiTokenSchema), apiTokenController.createToken);
router.delete('/:id', apiTokenController.revokeToken);

module.exports = router;
