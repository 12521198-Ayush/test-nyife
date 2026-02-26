'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const BusinessProfile = sequelize.define('BusinessProfile', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    accountId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      field: 'account_id',
      references: {
        model: 'whatsapp_accounts',
        key: 'id',
      },
    },
    about: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    address: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    profilePictureUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
      field: 'profile_picture_url',
    },
    vertical: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    websites: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
    },
  }, {
    tableName: 'business_profiles',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['account_id'], name: 'business_profiles_account_id_unique' },
    ],
  });

  BusinessProfile.associate = (models) => {
    BusinessProfile.belongsTo(models.WhatsAppAccount, {
      foreignKey: 'accountId',
      as: 'account',
    });
  };

  return BusinessProfile;
};
