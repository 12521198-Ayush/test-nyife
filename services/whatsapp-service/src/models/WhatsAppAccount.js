'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WhatsAppAccount = sequelize.define('WhatsAppAccount', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'organization_id',
    },
    wabaId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'waba_id',
    },
    phoneNumberId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      field: 'phone_number_id',
    },
    phoneNumber: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: 'phone_number',
    },
    displayName: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'display_name',
    },
    accessToken: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'access_token',
    },
    appSecret: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'app_secret',
    },
    webhookVerifyToken: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'webhook_verify_token',
    },
    qualityRating: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'quality_rating',
    },
    messagingLimit: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'messaging_limit',
    },
    status: {
      type: DataTypes.ENUM('active', 'disconnected', 'suspended'),
      allowNull: false,
      defaultValue: 'active',
    },
    apiVersion: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'v18.0',
      field: 'api_version',
    },
    autoReadReceipt: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'auto_read_receipt',
    },
  }, {
    tableName: 'whatsapp_accounts',
    timestamps: true,
    underscored: true,
    paranoid: true,
    indexes: [
      { fields: ['user_id'], name: 'whatsapp_accounts_user_id' },
      { fields: ['organization_id'], name: 'whatsapp_accounts_organization_id' },
      { fields: ['waba_id'], name: 'whatsapp_accounts_waba_id' },
      { unique: true, fields: ['phone_number_id'], name: 'whatsapp_accounts_phone_number_id_unique' },
    ],
  });

  WhatsAppAccount.associate = (models) => {
    WhatsAppAccount.hasMany(models.PhoneNumber, {
      foreignKey: 'accountId',
      as: 'phoneNumbers',
    });
    WhatsAppAccount.hasOne(models.BusinessProfile, {
      foreignKey: 'accountId',
      as: 'businessProfile',
    });
  };

  return WhatsAppAccount;
};
