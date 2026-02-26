'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PaymentIntent = sequelize.define('PaymentIntent', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    provider: {
      type: DataTypes.ENUM('razorpay', 'stripe'),
      allowNull: false,
    },
    purpose: {
      type: DataTypes.ENUM('subscription', 'wallet_recharge'),
      allowNull: false,
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Amount in paisa (INR) or cents (USD)',
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'INR',
    },
    status: {
      type: DataTypes.ENUM('created', 'processing', 'completed', 'failed', 'refunded'),
      allowNull: false,
      defaultValue: 'created',
    },
    providerOrderId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      unique: true,
      comment: 'Razorpay order_id or Stripe checkout session_id',
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: '{ planId, subscriptionId, walletAmount }',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'payment_intents',
    timestamps: true,
    indexes: [
      { fields: ['organizationId'] },
      { fields: ['userId'] },
      { fields: ['provider'] },
      { fields: ['status'] },
      { fields: ['providerOrderId'], unique: true },
    ],
  });

  PaymentIntent.associate = (models) => {
    PaymentIntent.hasMany(models.Payment, {
      foreignKey: 'paymentIntentId',
      as: 'payments',
    });
  };

  return PaymentIntent;
};
