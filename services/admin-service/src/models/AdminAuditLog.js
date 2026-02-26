'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdminAuditLog = sequelize.define('AdminAuditLog', {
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
    action: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'e.g. user.suspended, plan.updated, setting.changed, user.impersonated',
    },
    targetType: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'target_type',
      comment: 'e.g. user, plan, setting',
    },
    targetId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'target_id',
    },
    details: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Before/after values',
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
    tableName: 'admin_audit_logs',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['admin_id'] },
      { fields: ['action'] },
      { fields: ['target_type', 'target_id'] },
      { fields: ['created_at'] },
    ],
  });

  AdminAuditLog.associate = (models) => {
    AdminAuditLog.belongsTo(models.Admin, { foreignKey: 'adminId', as: 'admin' });
  };

  return AdminAuditLog;
};
