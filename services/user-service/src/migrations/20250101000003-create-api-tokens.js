'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('api_tokens', {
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
      name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      hashed_token: {
        type: Sequelize.STRING(64),
        allowNull: false,
        unique: true,
      },
      prefix: {
        type: Sequelize.STRING(8),
        allowNull: false,
      },
      scopes: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: JSON.stringify([]),
      },
      last_used_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      is_revoked: {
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
    });

    await queryInterface.addIndex('api_tokens', ['hashed_token'], {
      unique: true,
      name: 'api_tokens_hashed_token_unique',
    });
    await queryInterface.addIndex('api_tokens', ['user_id'], {
      name: 'api_tokens_user_id_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('api_tokens');
  },
};
