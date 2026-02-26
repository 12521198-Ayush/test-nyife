'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CampaignRecipient = sequelize.define('CampaignRecipient', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    campaignId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'campaign_id',
      references: {
        model: 'campaigns',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    contactId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'contact_id',
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    contactName: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'contact_name',
    },
    templateParams: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'template_params',
    },
    status: {
      type: DataTypes.ENUM('queued', 'sent', 'delivered', 'read', 'failed'),
      allowNull: false,
      defaultValue: 'queued',
    },
    waMessageId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'wa_message_id',
    },
    sentAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'sent_at',
    },
    deliveredAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'delivered_at',
    },
    readAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'read_at',
    },
    failedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'failed_at',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'retry_count',
    },
  }, {
    tableName: 'campaign_recipients',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['campaign_id'], name: 'campaign_recipients_campaign_id' },
      { fields: ['contact_id'], name: 'campaign_recipients_contact_id' },
      { fields: ['status'], name: 'campaign_recipients_status' },
    ],
  });

  CampaignRecipient.associate = (models) => {
    CampaignRecipient.belongsTo(models.Campaign, {
      foreignKey: 'campaign_id',
      as: 'campaign',
      onDelete: 'CASCADE',
    });
  };

  return CampaignRecipient;
};
