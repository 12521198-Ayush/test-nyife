'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('conversation_tags', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      conversation_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'conversations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      tag_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      tag_color: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: '#3B82F6',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('conversation_tags', ['conversation_id'], {
      name: 'conversation_tags_conversation_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('conversation_tags');
  },
};
