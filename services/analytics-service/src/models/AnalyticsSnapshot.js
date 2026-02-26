'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AnalyticsSnapshot = sequelize.define('AnalyticsSnapshot', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'organization_id',
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    metrics: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {
        messages: { sent: 0, received: 0, delivered: 0, read: 0, failed: 0, total: 0 },
        campaigns: { total: 0, completed: 0, deliveryRate: 0, readRate: 0 },
        contacts: { total: 0, new: 0, active: 0 },
        conversations: { total: 0, resolved: 0, avgResponseTimeSec: 0 },
        wallet: { balance: 0, spent: 0, recharged: 0 },
        automations: { triggered: 0, workflows_run: 0 },
      },
    },
  }, {
    tableName: 'analytics_snapshots',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['date'] },
      { fields: ['organization_id', 'date'], unique: true },
    ],
  });

  return AnalyticsSnapshot;
};
