'use strict';

const { Router } = require('express');
const couponController = require('../controllers/coupon.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const {
  validate,
  createCouponSchema,
  updateCouponSchema,
} = require('../utils/validators');

const router = Router();

// All routes require admin auth + plans.manage permission
router.use(adminAuth, checkPermission('plans.manage'));

router.get('/', couponController.listCoupons);
router.get('/:id', couponController.getCoupon);
router.post('/', validate(createCouponSchema), couponController.createCoupon);
router.put('/:id', validate(updateCouponSchema), couponController.updateCoupon);
router.delete('/:id', couponController.deleteCoupon);

module.exports = router;
