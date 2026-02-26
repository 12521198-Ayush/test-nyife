'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AgentMetrics = sequelize.define('AgentMetrics', {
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
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
      comment: 'Agent user ID',
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    conversationsHandled: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'conversations_handled',
    },
    messagesHandled: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'messages_handled',
    },
    avgResponseTimeSec: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'avg_response_time_sec',
    },
    firstResponseTimeSec: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'first_response_time_sec',
    },
    resolvedCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'resolved_count',
    },
    rating: {
      type: DataTypes.DECIMAL(3, 2),
      allowNull: true,
    },
  }, {
    tableName: 'agent_metrics',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['user_id'] },
      { fields: ['date'] },
      { fields: ['organization_id', 'user_id', 'date'], unique: true },
    ],
  });

  return AgentMetrics;
};
