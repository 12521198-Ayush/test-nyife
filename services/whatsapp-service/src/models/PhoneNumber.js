'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PhoneNumber = sequelize.define('PhoneNumber', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    accountId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'account_id',
      references: {
        model: 'whatsapp_accounts',
        key: 'id',
      },
    },
    phoneNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'phone_number',
    },
    displayPhoneNumber: {
      type: DataTypes.STRING(30),
      allowNull: true,
      field: 'display_phone_number',
    },
    verifiedName: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'verified_name',
    },
    qualityRating: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'quality_rating',
    },
    codeVerificationStatus: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'code_verification_status',
    },
    platform: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
  }, {
    tableName: 'phone_numbers',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['account_id'], name: 'phone_numbers_account_id' },
      { fields: ['phone_number'], name: 'phone_numbers_phone_number' },
    ],
  });

  PhoneNumber.associate = (models) => {
    PhoneNumber.belongsTo(models.WhatsAppAccount, {
      foreignKey: 'accountId',
      as: 'account',
    });
  };

  return PhoneNumber;
};
