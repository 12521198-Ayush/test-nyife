'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const { planIdParam } = require('../utils/validators');
const { listPlans, getPlan } = require('../controllers/plan.controller');

const router = Router();

// GET /plans — List all active plans (public, no auth required)
router.get('/', listPlans);

// GET /plans/:id — Get a single plan
router.get('/:id', validate(planIdParam, 'params'), getPlan);

module.exports = router;
