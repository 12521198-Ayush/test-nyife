'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const {
  createWorkflowSchema,
  updateWorkflowSchema,
  executeWorkflowSchema,
  paginationSchema,
} = require('../utils/validators');
const workflowController = require('../controllers/workflow.controller');

const router = Router();

router.get('/', validate(paginationSchema, 'query'), workflowController.listWorkflows);
router.post('/', validate(createWorkflowSchema), workflowController.createWorkflow);
router.get('/:id', workflowController.getWorkflow);
router.put('/:id', validate(updateWorkflowSchema), workflowController.updateWorkflow);
router.delete('/:id', workflowController.deleteWorkflow);
router.put('/:id/toggle', workflowController.toggleWorkflow);
router.post('/:id/execute', validate(executeWorkflowSchema), workflowController.executeWorkflow);
router.get('/:id/executions', validate(paginationSchema, 'query'), workflowController.listExecutions);
router.get('/executions/:executionId', workflowController.getExecution);

module.exports = router;
