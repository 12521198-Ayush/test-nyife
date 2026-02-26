'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { validateCouponSchema } = require('../utils/validators');
const { validateCoupon } = require('../controllers/coupon.controller');

const router = Router();

// POST /coupons/validate — Validate a coupon code (auth required)
router.post('/validate', extractUser, validate(validateCouponSchema), validateCoupon);

module.exports = router;
