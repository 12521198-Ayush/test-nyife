'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('conversations', {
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
      contact_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      whatsapp_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      contact_phone: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      contact_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      last_message_content: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      last_message_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_message_direction: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
      unread_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: Sequelize.ENUM('open', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
      },
      assigned_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      resolved_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      resolved_by: {
        type: Sequelize.UUID,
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
    });

    await queryInterface.addIndex('conversations', ['organization_id'], {
      name: 'conversations_organization_id',
    });
    await queryInterface.addIndex('conversations', ['contact_id'], {
      name: 'conversations_contact_id',
    });
    await queryInterface.addIndex('conversations', ['assigned_user_id'], {
      name: 'conversations_assigned_user_id',
    });
    await queryInterface.addIndex('conversations', ['status'], {
      name: 'conversations_status',
    });
    await queryInterface.addIndex('conversations', ['last_message_at'], {
      name: 'conversations_last_message_at',
    });
    await queryInterface.addIndex('conversations', ['organization_id', 'contact_id', 'whatsapp_account_id'], {
      unique: true,
      name: 'conversations_org_contact_waba_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('conversations');
  },
};
