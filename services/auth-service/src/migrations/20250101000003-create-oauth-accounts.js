'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('oauth_accounts', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      provider: {
        type: Sequelize.ENUM('google', 'facebook'),
        allowNull: false,
      },
      provider_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      provider_email: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      access_token: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      refresh_token: {
        type: Sequelize.TEXT,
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

    await queryInterface.addIndex('oauth_accounts', ['user_id', 'provider'], {
      unique: true,
      name: 'oauth_accounts_user_provider_unique',
    });
    await queryInterface.addIndex('oauth_accounts', ['provider_id'], { name: 'oauth_accounts_provider_id_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('oauth_accounts');
  },
};
