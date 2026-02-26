'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdminRefreshToken = sequelize.define('AdminRefreshToken', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    adminId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'admin_id',
      references: { model: 'admins', key: 'id' },
    },
    tokenHash: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'token_hash',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'expires_at',
    },
    isRevoked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_revoked',
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'ip_address',
    },
    userAgent: {
      type: DataTypes.STRING(512),
      allowNull: true,
      field: 'user_agent',
    },
  }, {
    tableName: 'admin_refresh_tokens',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  });

  AdminRefreshToken.associate = (models) => {
    AdminRefreshToken.belongsTo(models.Admin, { foreignKey: 'adminId', as: 'admin' });
  };

  return AdminRefreshToken;
};
