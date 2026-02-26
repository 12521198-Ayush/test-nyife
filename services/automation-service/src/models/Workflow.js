'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Workflow = sequelize.define('Workflow', {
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
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    triggerType: {
      type: DataTypes.ENUM('keyword', 'contact_created', 'contact_tagged', 'message_received', 'webhook', 'manual'),
      allowNull: false,
      field: 'trigger_type',
    },
    triggerConfig: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {},
      field: 'trigger_config',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
    nodes: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
      comment: '[{id, type:"trigger"|"condition"|"action"|"delay"|"branch", config:{}, position:{x,y}, connections:[{targetNodeId, condition}]}]',
    },
    totalExecutions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_executions',
    },
    activeExecutions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'active_executions',
    },
  }, {
    tableName: 'workflows',
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['organization_id', 'trigger_type', 'is_active'] },
    ],
  });

  Workflow.associate = (models) => {
    Workflow.hasMany(models.WorkflowExecution, {
      foreignKey: 'workflow_id',
      as: 'executions',
    });
  };

  return Workflow;
};
