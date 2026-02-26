'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('contacts', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      first_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      last_name: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      phone_number: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      custom_fields: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: '{}',
      },
      assigned_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      last_contacted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_inbound_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('contacts', ['organization_id'], {
      name: 'contacts_organization_id',
    });
    await queryInterface.addIndex('contacts', ['phone_number'], {
      name: 'contacts_phone_number',
    });
    await queryInterface.addIndex('contacts', ['email'], {
      name: 'contacts_email',
    });
    await queryInterface.addIndex('contacts', ['assigned_user_id'], {
      name: 'contacts_assigned_user_id',
    });
    await queryInterface.addIndex('contacts', ['organization_id', 'phone_number'], {
      unique: true,
      name: 'contacts_org_phone_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('contacts');
  },
};
