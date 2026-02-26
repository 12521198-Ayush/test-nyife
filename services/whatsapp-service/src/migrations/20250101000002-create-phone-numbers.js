'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('phone_numbers', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      account_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'whatsapp_accounts',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      phone_number: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      display_phone_number: {
        type: Sequelize.STRING(30),
        allowNull: true,
      },
      verified_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      quality_rating: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      code_verification_status: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      platform: {
        type: Sequelize.STRING(50),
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

    await queryInterface.addIndex('phone_numbers', ['account_id'], {
      name: 'phone_numbers_account_id',
    });
    await queryInterface.addIndex('phone_numbers', ['phone_number'], {
      name: 'phone_numbers_phone_number',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('phone_numbers');
  },
};
