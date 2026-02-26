'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserProfile = sequelize.define('UserProfile', {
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
    displayName: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'display_name',
    },
    firstName: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'first_name',
    },
    lastName: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'last_name',
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    avatarUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
      field: 'avatar_url',
    },
    language: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'en',
    },
    theme: {
      type: DataTypes.ENUM('light', 'dark', 'system'),
      allowNull: false,
      defaultValue: 'system',
    },
    timezone: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
  }, {
    tableName: 'user_profiles',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['user_id'], name: 'user_profiles_user_id_unique' },
    ],
  });

  UserProfile.associate = (models) => {
    UserProfile.hasOne(models.UserSetting, {
      foreignKey: 'userId',
      as: 'settings',
    });
    UserProfile.hasMany(models.ApiToken, {
      foreignKey: 'userId',
      sourceKey: 'userId',
      as: 'apiTokens',
    });
  };

  return UserProfile;
};
