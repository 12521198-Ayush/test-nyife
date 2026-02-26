'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MetricsCounter = sequelize.define('MetricsCounter', {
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
    metricName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'metric_name',
      comment: 'e.g., messages.sent, contacts.new, campaigns.completed',
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    hour: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 23,
      },
    },
    count: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
    },
  }, {
    tableName: 'metrics_counters',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['metric_name'] },
      { fields: ['date'] },
      { fields: ['organization_id', 'metric_name', 'date', 'hour'], unique: true },
    ],
  });

  return MetricsCounter;
};
