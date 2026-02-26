'use strict';

const { createLogger, response: { success, created, paginated } } = require('../../../../shared');
const workflowService = require('../services/workflow.service');

const logger = createLogger('automation-service:workflow-ctrl');

/**
 * GET /api/v1/workflows
 */
async function listWorkflows(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit, search, triggerType, isActive } = req.query;

    const result = await workflowService.listWorkflows(organizationId, { page, limit, search, triggerType, isActive });
    return paginated(res, result.workflows, result.total, result.page, result.limit, 'Workflows retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/workflows
 */
async function createWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    const workflow = await workflowService.createWorkflow(organizationId, req.body);
    return created(res, workflow, 'Workflow created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/workflows/:id
 */
async function getWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    const workflow = await workflowService.getWorkflow(organizationId, req.params.id);
    return success(res, workflow, 'Workflow retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/workflows/:id
 */
async function updateWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    const workflow = await workflowService.updateWorkflow(organizationId, req.params.id, req.body);
    return success(res, workflow, 'Workflow updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/v1/workflows/:id
 */
async function deleteWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    await workflowService.deleteWorkflow(organizationId, req.params.id);
    return success(res, null, 'Workflow deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/workflows/:id/toggle
 */
async function toggleWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    const workflow = await workflowService.toggleWorkflow(organizationId, req.params.id);
    return success(res, workflow, `Workflow ${workflow.isActive ? 'activated' : 'deactivated'}`);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/workflows/:id/execute
 */
async function executeWorkflow(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { contactId, triggerData } = req.body;

    const execution = await workflowService.executeWorkflow(
      req.params.id,
      contactId,
      triggerData,
      organizationId,
    );

    return created(res, execution, 'Workflow execution started');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/workflows/:id/executions
 */
async function listExecutions(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit } = req.query;

    const result = await workflowService.listExecutions(organizationId, req.params.id, { page, limit });
    return paginated(res, result.executions, result.total, result.page, result.limit, 'Workflow executions retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/workflows/executions/:executionId
 */
async function getExecution(req, res, next) {
  try {
    const execution = await workflowService.getExecution(req.params.executionId);
    return success(res, execution, 'Workflow execution retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listWorkflows,
  createWorkflow,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  toggleWorkflow,
  executeWorkflow,
  listExecutions,
  getExecution,
};
