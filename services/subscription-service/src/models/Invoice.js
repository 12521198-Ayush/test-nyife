'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Invoice = sequelize.define('Invoice', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    subscriptionId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    invoiceNumber: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    planName: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Base amount in paise/cents',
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
      comment: 'Final amount in paise/cents',
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'INR',
    },
    couponCode: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    discountAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      comment: 'Discount amount in paise/cents',
    },
    taxRate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    taxMode: {
      type: DataTypes.ENUM('inclusive', 'exclusive'),
      allowNull: false,
      defaultValue: 'exclusive',
    },
    status: {
      type: DataTypes.ENUM('paid', 'pending', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    pdfUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  }, {
    tableName: 'invoices',
    timestamps: true,
  });

  Invoice.associate = (models) => {
    Invoice.belongsTo(models.Subscription, { foreignKey: 'subscriptionId', as: 'subscription' });
  };

  return Invoice;
};
