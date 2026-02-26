'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Campaign = sequelize.define('Campaign', {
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
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    whatsappAccountId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'whatsapp_account_id',
    },
    templateId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'template_id',
    },
    templateName: {
      type: DataTypes.STRING(512),
      allowNull: true,
      field: 'template_name',
    },
    templateLanguage: {
      type: DataTypes.STRING(10),
      allowNull: true,
      field: 'template_language',
    },
    variableMapping: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'variable_mapping',
    },
    recipientSource: {
      type: DataTypes.ENUM('all', 'contacts', 'groups', 'tags'),
      allowNull: false,
      defaultValue: 'contacts',
      field: 'recipient_source',
    },
    recipientFilter: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'recipient_filter',
    },
    status: {
      type: DataTypes.ENUM('draft', 'scheduled', 'queued', 'processing', 'paused', 'completed', 'cancelled', 'failed'),
      allowNull: false,
      defaultValue: 'draft',
    },
    scheduledAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'scheduled_at',
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'started_at',
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at',
    },
    throttleRate: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 10,
      field: 'throttle_rate',
    },
    totalRecipients: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'total_recipients',
    },
    sentCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'sent_count',
    },
    deliveredCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'delivered_count',
    },
    readCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'read_count',
    },
    failedCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'failed_count',
    },
    costAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      field: 'cost_amount',
    },
    headerMediaUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'header_media_url',
    },
    headerMediaType: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'header_media_type',
    },
  }, {
    tableName: 'campaigns',
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'campaigns_organization_id' },
      { fields: ['user_id'], name: 'campaigns_user_id' },
      { fields: ['status'], name: 'campaigns_status' },
      { fields: ['scheduled_at'], name: 'campaigns_scheduled_at' },
    ],
  });

  Campaign.associate = (models) => {
    Campaign.hasMany(models.CampaignRecipient, {
      foreignKey: 'campaign_id',
      as: 'recipients',
      onDelete: 'CASCADE',
    });
    Campaign.hasOne(models.CampaignAnalytics, {
      foreignKey: 'campaign_id',
      as: 'analytics',
      onDelete: 'CASCADE',
    });
  };

  return Campaign;
};
