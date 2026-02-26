'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Transaction = sequelize.define('Transaction', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    walletId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('credit', 'debit'),
      allowNull: false,
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Amount in paise/cents',
    },
    balanceAfter: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: 'Balance after this transaction in paise/cents',
    },
    remarks: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    referenceType: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'e.g. message, subscription, recharge, admin_adjustment',
    },
    referenceId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  }, {
    tableName: 'transactions',
    timestamps: true,
    updatedAt: false,
    indexes: [
      { fields: ['wallet_id'] },
      { fields: ['user_id'] },
      { fields: ['created_at'] },
      { fields: ['reference_type', 'reference_id'] },
    ],
  });

  Transaction.associate = (models) => {
    Transaction.belongsTo(models.Wallet, { foreignKey: 'walletId', as: 'wallet' });
  };

  return Transaction;
};
