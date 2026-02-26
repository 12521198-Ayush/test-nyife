'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Role = sequelize.define('Role', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: true, // null for system roles
      field: 'organization_id',
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isSystem: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_system',
    },
    permissions: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
  }, {
    tableName: 'roles',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['organization_id', 'name'],
        name: 'roles_org_name_unique',
      },
    ],
  });

  Role.associate = (models) => {
    Role.belongsTo(models.Organization, {
      foreignKey: 'organizationId',
      as: 'organization',
    });
    Role.hasMany(models.OrganizationMember, {
      foreignKey: 'roleId',
      as: 'members',
    });
  };

  return Role;
};
