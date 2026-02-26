'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const OrganizationMember = sequelize.define('OrganizationMember', {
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
    roleId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'role_id',
    },
    isOwner: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_owner',
    },
    invitedBy: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'invited_by',
    },
    invitedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'invited_at',
    },
    joinedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'joined_at',
    },
  }, {
    tableName: 'organization_members',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['organization_id', 'user_id'],
        name: 'org_members_org_user_unique',
      },
      { fields: ['user_id'], name: 'org_members_user_id_idx' },
    ],
  });

  OrganizationMember.associate = (models) => {
    OrganizationMember.belongsTo(models.Organization, {
      foreignKey: 'organizationId',
      as: 'organization',
    });
    OrganizationMember.belongsTo(models.Role, {
      foreignKey: 'roleId',
      as: 'role',
    });
  };

  return OrganizationMember;
};
