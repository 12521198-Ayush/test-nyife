'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Subscription = sequelize.define('Subscription', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      comment: 'Cross-service reference to user',
    },
    planId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      comment: 'Cross-service reference to organization',
    },
    status: {
      type: DataTypes.ENUM('pending', 'active', 'expired', 'cancelled', 'past_due'),
      allowNull: false,
      defaultValue: 'pending',
    },
    startDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    endDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Plan price in paise/cents',
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'INR',
    },
    couponId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    taxAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      comment: 'Tax amount in paise/cents',
    },
    totalAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Final amount after tax and discount in paise/cents',
    },
    paymentId: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: 'Cross-service reference to payment',
    },
    autoRenew: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  }, {
    tableName: 'subscriptions',
    timestamps: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['organization_id'] },
      { fields: ['status'] },
      { fields: ['end_date'] },
    ],
  });

  Subscription.associate = (models) => {
    Subscription.belongsTo(models.Plan, { foreignKey: 'planId', as: 'plan' });
    Subscription.hasMany(models.Invoice, { foreignKey: 'subscriptionId', as: 'invoices' });
    Subscription.hasMany(models.CouponUsage, { foreignKey: 'subscriptionId', as: 'couponUsages' });
  };

  return Subscription;
};
