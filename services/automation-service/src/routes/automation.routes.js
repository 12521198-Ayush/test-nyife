'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const {
  createAutomationRuleSchema,
  updateAutomationRuleSchema,
  testAutomationSchema,
  paginationSchema,
} = require('../utils/validators');
const automationController = require('../controllers/automation.controller');

const router = Router();

router.get('/', validate(paginationSchema, 'query'), automationController.listRules);
router.post('/', validate(createAutomationRuleSchema), automationController.createRule);
router.get('/:id', automationController.getRule);
router.put('/:id', validate(updateAutomationRuleSchema), automationController.updateRule);
router.delete('/:id', automationController.deleteRule);
router.put('/:id/toggle', automationController.toggleRule);
router.post('/:id/test', validate(testAutomationSchema), automationController.testRule);

module.exports = router;
