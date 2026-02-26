'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Refund = sequelize.define('Refund', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    paymentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'payments',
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
    providerRefundId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      unique: true,
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    reason: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('pending', 'processed', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    processedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'refunds',
    timestamps: true,
    indexes: [
      { fields: ['paymentId'] },
      { fields: ['organizationId'] },
      { fields: ['providerRefundId'], unique: true },
    ],
  });

  Refund.associate = (models) => {
    Refund.belongsTo(models.Payment, {
      foreignKey: 'paymentId',
      as: 'payment',
    });
  };

  return Refund;
};
