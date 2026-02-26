'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const GroupMember = sequelize.define('GroupMember', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    groupId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'group_id',
      references: {
        model: 'groups',
        key: 'id',
      },
    },
    contactId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'contact_id',
      references: {
        model: 'contacts',
        key: 'id',
      },
    },
  }, {
    tableName: 'group_members',
    timestamps: true,
    underscored: true,
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['group_id', 'contact_id'],
        name: 'group_members_group_contact_unique',
      },
    ],
  });

  return GroupMember;
};
