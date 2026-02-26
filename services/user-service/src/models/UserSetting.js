'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserSetting = sequelize.define('UserSetting', {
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
    notificationPreferences: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {
        emailNotifications: true,
        pushNotifications: true,
        campaignAlerts: true,
        billingAlerts: true,
        securityAlerts: true,
        marketingEmails: false,
        weeklyReport: true,
      },
      field: 'notification_preferences',
    },
  }, {
    tableName: 'user_settings',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['user_id'], name: 'user_settings_user_id_unique' },
    ],
  });

  UserSetting.associate = (models) => {
    UserSetting.belongsTo(models.UserProfile, {
      foreignKey: 'userId',
      as: 'profile',
    });
  };

  return UserSetting;
};
