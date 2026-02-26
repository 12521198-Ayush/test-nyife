'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const RefreshToken = sequelize.define('RefreshToken', {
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
    token: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    deviceFingerprint: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'device_fingerprint',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'expires_at',
    },
    isRevoked: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_revoked',
    },
  }, {
    tableName: 'refresh_tokens',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['token'] },
      { fields: ['user_id'] },
    ],
  });

  RefreshToken.associate = (models) => {
    RefreshToken.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  };

  return RefreshToken;
};
