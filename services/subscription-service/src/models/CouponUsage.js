'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CouponUsage = sequelize.define('CouponUsage', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    couponId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    subscriptionId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    discountAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Discount applied in paise/cents',
    },
  }, {
    tableName: 'coupon_usages',
    timestamps: true,
    updatedAt: false,
  });

  CouponUsage.associate = (models) => {
    CouponUsage.belongsTo(models.Coupon, { foreignKey: 'couponId', as: 'coupon' });
    CouponUsage.belongsTo(models.Subscription, { foreignKey: 'subscriptionId', as: 'subscription' });
  };

  return CouponUsage;
};
