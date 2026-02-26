'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ImportJob = sequelize.define('ImportJob', {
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
    },
    fileName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'file_name',
    },
    totalRows: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_rows',
    },
    successCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'success_count',
    },
    failedCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'failed_count',
    },
    duplicateCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'duplicate_count',
    },
    status: {
      type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    errors: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  }, {
    tableName: 'import_jobs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'import_jobs_organization_id' },
      { fields: ['user_id'], name: 'import_jobs_user_id' },
      { fields: ['status'], name: 'import_jobs_status' },
    ],
  });

  return ImportJob;
};
