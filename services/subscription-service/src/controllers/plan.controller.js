'use strict';

const { createLogger, success } = require('../../../../shared');
const PlanService = require('../services/plan.service');
const db = require('../models');

const logger = createLogger('subscription-service:plan-controller');
const planService = new PlanService(db);

/**
 * GET /plans — List all active plans (public)
 */
async function listPlans(req, res, next) {
  try {
    const plans = await planService.listActivePlans();
    return success(res, plans, 'Plans fetched successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /plans/:id — Get a single plan by ID
 */
async function getPlan(req, res, next) {
  try {
    const plan = await planService.getPlanById(req.params.id);
    return success(res, plan, 'Plan fetched successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = { listPlans, getPlan };
