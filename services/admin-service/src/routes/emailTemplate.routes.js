'use strict';

const { Router } = require('express');
const emailTemplateController = require('../controllers/emailTemplate.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const { validate, updateEmailTemplateSchema, testEmailSchema } = require('../utils/validators');

const router = Router();

// All routes require admin auth + settings.manage
router.use(adminAuth, checkPermission('settings.manage'));

router.get('/', emailTemplateController.listTemplates);
router.get('/:id', emailTemplateController.getTemplate);
router.put('/:id', validate(updateEmailTemplateSchema), emailTemplateController.updateTemplate);
router.post('/:id/test', validate(testEmailSchema), emailTemplateController.testTemplate);

module.exports = router;
