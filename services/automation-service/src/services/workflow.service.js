'use strict';

const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const { createLogger, NotFoundError } = require('../../../../shared');
const db = require('../models');
const { getRedisClient } = require('../config/redis');
const { publishEvent } = require('../kafka/producers/index');

const logger = createLogger('automation-service:workflow');
const { Workflow, WorkflowExecution, ExecutionLog, sequelize } = db;

const MESSAGE_SERVICE_URL = process.env.MESSAGE_SERVICE_URL || 'http://localhost:3010';
const CONTACT_SERVICE_URL = process.env.CONTACT_SERVICE_URL || 'http://localhost:3007';

// ─── CRUD ──────────────────────────────────────────────────────────────────

async function createWorkflow(organizationId, data) {
  const workflow = await Workflow.create({
    ...data,
    organizationId,
  });

  logger.info('Workflow created', { workflowId: workflow.id, organizationId });
  return workflow;
}

async function listWorkflows(organizationId, { page = 1, limit = 20, search, triggerType, isActive }) {
  const where = { organizationId };

  if (triggerType) where.triggerType = triggerType;
  if (isActive !== null && isActive !== undefined) {
    where.isActive = isActive === 'true' || isActive === true;
  }
  if (search) {
    where.name = { [Op.like]: `%${search}%` };
  }

  const offset = (page - 1) * limit;
  const { count, rows } = await Workflow.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { workflows: rows, total: count, page: Number(page), limit: Number(limit) };
}

async function getWorkflow(organizationId, workflowId) {
  const workflow = await Workflow.findOne({
    where: { id: workflowId, organizationId },
  });

  if (!workflow) throw new NotFoundError('Workflow not found');
  return workflow;
}

async function updateWorkflow(organizationId, workflowId, data) {
  const workflow = await getWorkflow(organizationId, workflowId);
  await workflow.update(data);

  logger.info('Workflow updated', { workflowId, organizationId });
  return workflow;
}

async function deleteWorkflow(organizationId, workflowId) {
  const workflow = await getWorkflow(organizationId, workflowId);
  await workflow.destroy();

  logger.info('Workflow deleted', { workflowId, organizationId });
}

async function toggleWorkflow(organizationId, workflowId) {
  const workflow = await getWorkflow(organizationId, workflowId);
  await workflow.update({ isActive: !workflow.isActive });

  logger.info('Workflow toggled', { workflowId, isActive: workflow.isActive, organizationId });
  return workflow;
}

// ─── Execution ─────────────────────────────────────────────────────────────

async function listExecutions(organizationId, workflowId, { page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const { count, rows } = await WorkflowExecution.findAndCountAll({
    where: { workflowId, organizationId },
    order: [['startedAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { executions: rows, total: count, page: Number(page), limit: Number(limit) };
}

async function getExecution(executionId) {
  const execution = await WorkflowExecution.findByPk(executionId, {
    include: [
      { model: ExecutionLog, as: 'logs', order: [['executedAt', 'ASC']] },
      { model: Workflow, as: 'workflow', attributes: ['id', 'name', 'triggerType'] },
    ],
  });

  if (!execution) throw new NotFoundError('Workflow execution not found');
  return execution;
}

/**
 * Execute a workflow for a given contact.
 */
async function executeWorkflow(workflowId, contactId, triggerData = {}, organizationId) {
  const workflow = await Workflow.findByPk(workflowId);
  if (!workflow) throw new NotFoundError('Workflow not found');

  if (!workflow.isActive) {
    logger.warn('Attempted to execute inactive workflow', { workflowId });
    return null;
  }

  const orgId = organizationId || workflow.organizationId;

  // Create execution record
  const execution = await WorkflowExecution.create({
    workflowId,
    organizationId: orgId,
    contactId,
    status: 'running',
    context: { triggerData, variables: {} },
    startedAt: new Date(),
  });

  // Increment counters
  await Workflow.update(
    {
      totalExecutions: sequelize.literal('total_executions + 1'),
      activeExecutions: sequelize.literal('active_executions + 1'),
    },
    { where: { id: workflowId } },
  );

  logger.info('Workflow execution started', {
    executionId: execution.id,
    workflowId,
    contactId,
  });

  // Run nodes asynchronously
  processNodes(workflow, execution, triggerData).catch((err) => {
    logger.error('Workflow execution failed', {
      executionId: execution.id,
      error: err.message,
      stack: err.stack,
    });
  });

  return execution;
}

/**
 * Process workflow nodes sequentially starting from the trigger node.
 */
async function processNodes(workflow, execution, triggerData) {
  const nodes = workflow.nodes || [];
  if (nodes.length === 0) {
    await completeExecution(execution, 'completed');
    return;
  }

  // Find the trigger node (starting point)
  const triggerNode = nodes.find((n) => n.type === 'trigger');
  if (!triggerNode) {
    await completeExecution(execution, 'failed', 'No trigger node found in workflow');
    return;
  }

  let context = { triggerData, variables: {}, ...execution.context };

  try {
    await executeNode(triggerNode, nodes, execution, context, workflow);
    await completeExecution(execution, 'completed');
  } catch (err) {
    await completeExecution(execution, 'failed', err.message);
  }
}

/**
 * Execute a single node and follow connections.
 */
async function executeNode(node, allNodes, execution, context, workflow) {
  const startTime = Date.now();
  let output = null;
  let status = 'success';
  let errorMessage = null;

  try {
    // Update current node on execution
    await execution.update({ currentNodeId: node.id, context });

    switch (node.type) {
      case 'trigger':
        output = { triggerData: context.triggerData };
        break;

      case 'condition':
        output = await executeConditionNode(node, context);
        break;

      case 'action':
        output = await executeActionNode(node, context, execution);
        break;

      case 'delay':
        await executeDelayNode(node, context, execution, allNodes, workflow);
        return; // Delay will resume later

      case 'branch':
        output = await executeBranchNode(node, context);
        break;

      default:
        status = 'skipped';
        output = { reason: `Unknown node type: ${node.type}` };
    }
  } catch (err) {
    status = 'failed';
    errorMessage = err.message;
    output = { error: err.message };
  }

  const duration = Date.now() - startTime;

  // Log execution
  await ExecutionLog.create({
    executionId: execution.id,
    nodeId: node.id,
    nodeType: node.type,
    input: { config: node.config, context: { variables: context.variables } },
    output,
    status,
    errorMessage,
    executedAt: new Date(),
    duration,
  });

  if (status === 'failed') {
    throw new Error(errorMessage);
  }

  // Follow connections
  const connections = node.connections || [];
  let nextNodeId = null;

  if (node.type === 'condition' || node.type === 'branch') {
    // For condition/branch, output determines which connection to follow
    const branch = output?.branch || 'default';
    const conn = connections.find((c) => c.condition === branch) || connections[0];
    nextNodeId = conn?.targetNodeId;
  } else {
    // Follow the first connection
    nextNodeId = connections[0]?.targetNodeId;
  }

  if (nextNodeId) {
    const nextNode = allNodes.find((n) => n.id === nextNodeId);
    if (nextNode) {
      await executeNode(nextNode, allNodes, execution, context, workflow);
    }
  }
}

/**
 * Execute a condition node — evaluate condition and return branch.
 */
async function executeConditionNode(node, context) {
  const { config } = node;
  const { field, operator, value } = config || {};

  // Resolve the field value from context
  const fieldValue = resolveField(field, context);

  let result = false;
  switch (operator) {
    case 'equals':
      result = String(fieldValue) === String(value);
      break;
    case 'not_equals':
      result = String(fieldValue) !== String(value);
      break;
    case 'contains':
      result = String(fieldValue || '').includes(String(value));
      break;
    case 'not_contains':
      result = !String(fieldValue || '').includes(String(value));
      break;
    case 'starts_with':
      result = String(fieldValue || '').startsWith(String(value));
      break;
    case 'ends_with':
      result = String(fieldValue || '').endsWith(String(value));
      break;
    case 'greater_than':
      result = Number(fieldValue) > Number(value);
      break;
    case 'less_than':
      result = Number(fieldValue) < Number(value);
      break;
    case 'exists':
      result = fieldValue !== undefined && fieldValue !== null;
      break;
    case 'not_exists':
      result = fieldValue === undefined || fieldValue === null;
      break;
    default:
      result = Boolean(fieldValue);
  }

  return { branch: result ? 'true' : 'false', fieldValue, operator, expected: value };
}

/**
 * Execute an action node.
 */
async function executeActionNode(node, context, execution) {
  const { config } = node;
  const { actionType } = config || {};

  switch (actionType) {
    case 'send_message': {
      const { messageType = 'text', content, templateId, templateParams } = config;
      const response = await axios.post(
        `${MESSAGE_SERVICE_URL}/api/v1/messages/send`,
        {
          contactId: execution.contactId,
          organizationId: execution.organizationId,
          type: messageType,
          content,
          templateId,
          templateParams,
        },
        {
          headers: {
            'x-user-id': 'system',
            'x-organization-id': execution.organizationId,
          },
          timeout: 10000,
        },
      );
      return { actionType, result: response.data };
    }

    case 'add_tag': {
      const { tagName } = config;
      const response = await axios.post(
        `${CONTACT_SERVICE_URL}/api/v1/contacts/${execution.contactId}/tags`,
        { tag: tagName },
        {
          headers: {
            'x-user-id': 'system',
            'x-organization-id': execution.organizationId,
          },
          timeout: 10000,
        },
      );
      return { actionType, result: response.data };
    }

    case 'remove_tag': {
      const { tagName } = config;
      const response = await axios.delete(
        `${CONTACT_SERVICE_URL}/api/v1/contacts/${execution.contactId}/tags/${encodeURIComponent(tagName)}`,
        {
          headers: {
            'x-user-id': 'system',
            'x-organization-id': execution.organizationId,
          },
          timeout: 10000,
        },
      );
      return { actionType, result: response.data };
    }

    case 'assign_agent': {
      const { agentId } = config;
      const response = await axios.put(
        `${CONTACT_SERVICE_URL}/api/v1/contacts/${execution.contactId}/assign`,
        { agentId },
        {
          headers: {
            'x-user-id': 'system',
            'x-organization-id': execution.organizationId,
          },
          timeout: 10000,
        },
      );
      return { actionType, result: response.data };
    }

    case 'set_variable': {
      const { variableName, variableValue } = config;
      context.variables[variableName] = variableValue;
      return { actionType, variableName, variableValue };
    }

    case 'http_request': {
      const { url, method = 'POST', headers = {}, body = {} } = config;
      const response = await axios({
        url,
        method,
        headers,
        data: body,
        timeout: 15000,
      });
      return { actionType, status: response.status, data: response.data };
    }

    default:
      return { actionType, result: 'Unknown action type' };
  }
}

/**
 * Execute a delay node — schedule continuation via Redis.
 */
async function executeDelayNode(node, context, execution, allNodes, workflow) {
  const { config } = node;
  const { delaySeconds = 60 } = config || {};

  const redis = getRedisClient();
  const resumeKey = `delay:${execution.id}:${node.id}`;

  // Store state for resumption
  const resumeData = {
    executionId: execution.id,
    workflowId: workflow.id,
    nodeId: node.id,
    context: JSON.stringify(context),
    resumeAt: new Date(Date.now() + delaySeconds * 1000).toISOString(),
  };

  await redis.set(resumeKey, JSON.stringify(resumeData), 'EX', delaySeconds + 300); // Extra 5min buffer

  // Log the delay
  await ExecutionLog.create({
    executionId: execution.id,
    nodeId: node.id,
    nodeType: 'delay',
    input: { delaySeconds },
    output: { resumeAt: resumeData.resumeAt, resumeKey },
    status: 'success',
    executedAt: new Date(),
    duration: 0,
  });

  // Update execution to paused
  await execution.update({
    status: 'paused',
    currentNodeId: node.id,
    context,
  });

  logger.info('Workflow paused for delay', {
    executionId: execution.id,
    delaySeconds,
    resumeKey,
  });
}

/**
 * Execute a branch node — evaluate multiple conditions.
 */
async function executeBranchNode(node, context) {
  const { config } = node;
  const { branches = [] } = config || {};

  for (const branch of branches) {
    const { name, field, operator, value } = branch;
    const fieldValue = resolveField(field, context);

    let matches = false;
    switch (operator) {
      case 'equals':
        matches = String(fieldValue) === String(value);
        break;
      case 'contains':
        matches = String(fieldValue || '').includes(String(value));
        break;
      case 'exists':
        matches = fieldValue !== undefined && fieldValue !== null;
        break;
      default:
        matches = Boolean(fieldValue);
    }

    if (matches) {
      return { branch: name, matched: true };
    }
  }

  return { branch: 'default', matched: false };
}

/**
 * Resolve a field path from context (e.g., "triggerData.message.text").
 */
function resolveField(fieldPath, context) {
  if (!fieldPath) return undefined;

  const parts = fieldPath.split('.');
  let current = context;

  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }

  return current;
}

/**
 * Complete a workflow execution.
 */
async function completeExecution(execution, status, errorMessage = null) {
  await execution.update({
    status,
    completedAt: new Date(),
    errorMessage,
    currentNodeId: null,
  });

  // Decrement active executions
  await Workflow.update(
    { activeExecutions: sequelize.literal('GREATEST(active_executions - 1, 0)') },
    { where: { id: execution.workflowId } },
  );

  logger.info('Workflow execution completed', {
    executionId: execution.id,
    status,
    errorMessage,
  });
}

/**
 * Resume delayed workflow executions (called by cron/interval).
 */
async function resumeDelayedExecutions() {
  const redis = getRedisClient();
  const pattern = 'delay:*';

  let cursor = '0';
  do {
    // Use SCAN with the raw key prefix since keyPrefix is set
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;

    for (const key of keys) {
      try {
        const rawData = await redis.get(key);
        if (!rawData) continue;

        const data = JSON.parse(rawData);
        const resumeAt = new Date(data.resumeAt);

        if (resumeAt <= new Date()) {
          logger.info('Resuming delayed execution', {
            executionId: data.executionId,
            nodeId: data.nodeId,
          });

          const execution = await WorkflowExecution.findByPk(data.executionId);
          if (!execution || execution.status !== 'paused') {
            await redis.del(key);
            continue;
          }

          const workflow = await Workflow.findByPk(data.workflowId);
          if (!workflow) {
            await completeExecution(execution, 'failed', 'Workflow no longer exists');
            await redis.del(key);
            continue;
          }

          // Mark as running again
          await execution.update({ status: 'running' });

          const context = JSON.parse(data.context);
          const nodes = workflow.nodes || [];
          const currentNode = nodes.find((n) => n.id === data.nodeId);

          if (!currentNode) {
            await completeExecution(execution, 'failed', 'Delay node no longer exists');
            await redis.del(key);
            continue;
          }

          // Find the next node after the delay
          const nextConn = currentNode.connections?.[0];
          if (nextConn) {
            const nextNode = nodes.find((n) => n.id === nextConn.targetNodeId);
            if (nextNode) {
              processNodes(workflow, execution, context.triggerData).catch((err) => {
                logger.error('Error resuming workflow', {
                  executionId: execution.id,
                  error: err.message,
                });
              });
            } else {
              await completeExecution(execution, 'completed');
            }
          } else {
            await completeExecution(execution, 'completed');
          }

          await redis.del(key);
        }
      } catch (err) {
        logger.error('Error processing delayed execution', { key, error: err.message });
      }
    }
  } while (cursor !== '0');
}

module.exports = {
  createWorkflow,
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  toggleWorkflow,
  executeWorkflow,
  listExecutions,
  getExecution,
  resumeDelayedExecutions,
};
