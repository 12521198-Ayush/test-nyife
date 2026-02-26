'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WorkflowExecution = sequelize.define('WorkflowExecution', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    workflowId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'workflow_id',
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'organization_id',
    },
    contactId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'contact_id',
    },
    currentNodeId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'current_node_id',
    },
    status: {
      type: DataTypes.ENUM('running', 'completed', 'failed', 'paused', 'cancelled'),
      allowNull: false,
      defaultValue: 'running',
    },
    context: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {},
      comment: 'Runtime variables and data for the workflow execution',
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'started_at',
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
  }, {
    tableName: 'workflow_executions',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workflow_id'] },
      { fields: ['status'] },
      { fields: ['organization_id'] },
      { fields: ['contact_id'] },
    ],
  });

  WorkflowExecution.associate = (models) => {
    WorkflowExecution.belongsTo(models.Workflow, {
      foreignKey: 'workflow_id',
      as: 'workflow',
    });
    WorkflowExecution.hasMany(models.ExecutionLog, {
      foreignKey: 'execution_id',
      as: 'logs',
    });
  };

  return WorkflowExecution;
};
