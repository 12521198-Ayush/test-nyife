'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Wallet = sequelize.define('Wallet', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
    },
    balance: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      comment: 'Amount in paise/cents',
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'INR',
    },
    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: 'Optimistic locking version',
    },
  }, {
    tableName: 'wallets',
    timestamps: true,
    indexes: [
      { unique: true, fields: ['user_id'] },
    ],
  });

  Wallet.associate = (models) => {
    Wallet.hasMany(models.Transaction, { foreignKey: 'walletId', as: 'transactions' });
  };

  return Wallet;
};
