'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const OAuthAccount = sequelize.define('OAuthAccount', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
      references: { model: 'users', key: 'id' },
    },
    provider: {
      type: DataTypes.ENUM('google', 'facebook'),
      allowNull: false,
    },
    providerId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'provider_id',
    },
    providerEmail: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'provider_email',
    },
    accessToken: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'access_token',
    },
    refreshToken: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'refresh_token',
    },
  }, {
    tableName: 'oauth_accounts',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'provider'],
        name: 'oauth_accounts_user_provider_unique',
      },
      { fields: ['provider_id'] },
    ],
  });

  OAuthAccount.associate = (models) => {
    OAuthAccount.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  };

  return OAuthAccount;
};
