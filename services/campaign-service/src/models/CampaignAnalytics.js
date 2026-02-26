'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CampaignAnalytics = sequelize.define('CampaignAnalytics', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    campaignId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      field: 'campaign_id',
      references: {
        model: 'campaigns',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    deliveryRate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      defaultValue: 0,
      field: 'delivery_rate',
    },
    readRate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      defaultValue: 0,
      field: 'read_rate',
    },
    failureRate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      defaultValue: 0,
      field: 'failure_rate',
    },
    avgDeliveryTimeSec: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'avg_delivery_time_sec',
    },
    costTotal: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      field: 'cost_total',
    },
  }, {
    tableName: 'campaign_analytics',
    timestamps: true,
    createdAt: false,
    underscored: true,
  });

  CampaignAnalytics.associate = (models) => {
    CampaignAnalytics.belongsTo(models.Campaign, {
      foreignKey: 'campaign_id',
      as: 'campaign',
      onDelete: 'CASCADE',
    });
  };

  return CampaignAnalytics;
};
