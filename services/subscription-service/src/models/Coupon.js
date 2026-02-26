'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Coupon = sequelize.define('Coupon', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    discountType: {
      type: DataTypes.ENUM('percentage', 'flat'),
      allowNull: false,
    },
    discountValue: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'Percentage value (0-100) or flat amount in paise/cents',
    },
    minPurchase: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      comment: 'Minimum purchase amount in paise/cents',
    },
    maxUses: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'null = unlimited',
    },
    maxUsesPerUser: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    validFrom: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    validUntil: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    applicablePlanIds: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Array of plan IDs this coupon applies to. null = all plans',
    },
  }, {
    tableName: 'coupons',
    timestamps: true,
  });

  Coupon.associate = (models) => {
    Coupon.hasMany(models.CouponUsage, { foreignKey: 'couponId', as: 'usages' });
  };

  return Coupon;
};
