'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('whatsapp_accounts', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      waba_id: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      phone_number_id: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true,
      },
      phone_number: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      display_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      access_token: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      app_secret: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      webhook_verify_token: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      quality_rating: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      messaging_limit: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('active', 'disconnected', 'suspended'),
        allowNull: false,
        defaultValue: 'active',
      },
      api_version: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'v18.0',
      },
      auto_read_receipt: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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

    await queryInterface.addIndex('whatsapp_accounts', ['user_id'], {
      name: 'whatsapp_accounts_user_id',
    });
    await queryInterface.addIndex('whatsapp_accounts', ['organization_id'], {
      name: 'whatsapp_accounts_organization_id',
    });
    await queryInterface.addIndex('whatsapp_accounts', ['waba_id'], {
      name: 'whatsapp_accounts_waba_id',
    });
    await queryInterface.addIndex('whatsapp_accounts', ['phone_number_id'], {
      unique: true,
      name: 'whatsapp_accounts_phone_number_id_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('whatsapp_accounts');
  },
};
