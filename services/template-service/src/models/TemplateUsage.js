'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TemplateUsage = sequelize.define('TemplateUsage', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    templateId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'template_id',
      references: {
        model: 'templates',
        key: 'id',
      },
    },
    usedInCampaignId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'used_in_campaign_id',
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
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_used_at',
    },
  }, {
    tableName: 'template_usages',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['template_id'], name: 'template_usages_template_id' },
      { fields: ['used_in_campaign_id'], name: 'template_usages_campaign_id' },
    ],
  });

  TemplateUsage.associate = (models) => {
    TemplateUsage.belongsTo(models.Template, {
      foreignKey: 'template_id',
      as: 'template',
    });
  };

  return TemplateUsage;
};
