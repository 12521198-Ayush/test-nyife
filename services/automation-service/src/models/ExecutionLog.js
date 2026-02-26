'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ExecutionLog = sequelize.define('ExecutionLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    executionId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'execution_id',
    },
    nodeId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'node_id',
    },
    nodeType: {
      type: DataTypes.STRING(50),
      allowNull: false,
      field: 'node_type',
    },
    input: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    output: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('success', 'failed', 'skipped'),
      allowNull: false,
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    executedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'executed_at',
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Duration in milliseconds',
    },
  }, {
    tableName: 'execution_logs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['execution_id'] },
      { fields: ['node_id'] },
    ],
  });

  ExecutionLog.associate = (models) => {
    ExecutionLog.belongsTo(models.WorkflowExecution, {
      foreignKey: 'execution_id',
      as: 'execution',
    });
  };

  return ExecutionLog;
};
