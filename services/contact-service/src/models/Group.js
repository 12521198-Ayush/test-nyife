'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Group = sequelize.define('Group', {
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
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    memberCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'member_count',
    },
  }, {
    tableName: 'groups',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'groups_organization_id' },
    ],
  });

  Group.associate = (models) => {
    Group.belongsToMany(models.Contact, {
      through: models.GroupMember,
      foreignKey: 'groupId',
      otherKey: 'contactId',
      as: 'members',
    });
  };

  return Group;
};
