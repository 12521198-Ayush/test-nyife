'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ApiToken = sequelize.define('ApiToken', {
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
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    hashedToken: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
      field: 'hashed_token',
    },
    prefix: {
      type: DataTypes.STRING(8),
      allowNull: false,
    },
    scopes: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_used_at',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'expires_at',
    },
    isRevoked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_revoked',
    },
  }, {
    tableName: 'api_tokens',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['hashed_token'], name: 'api_tokens_hashed_token_unique' },
      { fields: ['user_id'], name: 'api_tokens_user_id_idx' },
    ],
  });

  ApiToken.associate = (models) => {
    ApiToken.belongsTo(models.UserProfile, {
      foreignKey: 'userId',
      targetKey: 'userId',
      as: 'profile',
    });
  };

  return ApiToken;
};
