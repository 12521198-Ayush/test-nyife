'use strict';

const { DataTypes } = require('sequelize');

const DEFAULT_CATEGORIES = {
  message: { email: true, inApp: true },
  campaign: { email: true, inApp: true },
  payment: { email: true, inApp: true },
  subscription: { email: true, inApp: true },
  system: { email: false, inApp: true },
  support: { email: true, inApp: true },
  contact: { email: false, inApp: true },
};

module.exports = (sequelize) => {
  const NotificationPreference = sequelize.define('NotificationPreference', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      field: 'user_id',
    },
    emailEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'email_enabled',
    },
    inAppEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'in_app_enabled',
    },
    categories: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: DEFAULT_CATEGORIES,
    },
    quietHoursEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'quiet_hours_enabled',
    },
    quietHoursStart: {
      type: DataTypes.STRING(5),
      allowNull: true,
      field: 'quiet_hours_start',
      comment: 'HH:mm format, e.g. 22:00',
    },
    quietHoursEnd: {
      type: DataTypes.STRING(5),
      allowNull: true,
      field: 'quiet_hours_end',
      comment: 'HH:mm format, e.g. 08:00',
    },
    timezone: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'UTC',
    },
  }, {
    tableName: 'notification_preferences',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['user_id'] },
    ],
  });

  NotificationPreference.DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;

  NotificationPreference.associate = () => {
    // No local associations
  };

  return NotificationPreference;
};
