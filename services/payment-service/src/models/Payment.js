'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Payment = sequelize.define('Payment', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    paymentIntentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'payment_intents',
        key: 'id',
      },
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
    providerPaymentId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      comment: 'Razorpay payment_id or Stripe payment_intent_id',
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'INR',
    },
    status: {
      type: DataTypes.ENUM('captured', 'failed', 'refunded'),
      allowNull: false,
    },
    method: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'card, upi, netbanking, wallet',
    },
    providerData: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Full provider response',
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'payments',
    timestamps: true,
    indexes: [
      { fields: ['providerPaymentId'], unique: true },
      { fields: ['paymentIntentId'] },
      { fields: ['organizationId'] },
      { fields: ['userId'] },
    ],
  });

  Payment.associate = (models) => {
    Payment.belongsTo(models.PaymentIntent, {
      foreignKey: 'paymentIntentId',
      as: 'paymentIntent',
    });
    Payment.hasMany(models.Refund, {
      foreignKey: 'paymentId',
      as: 'refunds',
    });
  };

  return Payment;
};
