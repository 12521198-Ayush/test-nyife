'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('messages', {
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
      conversation_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      whatsapp_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      wa_message_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
        unique: true,
      },
      direction: {
        type: Sequelize.ENUM('inbound', 'outbound'),
        allowNull: false,
      },
      message_type: {
        type: Sequelize.ENUM(
          'text', 'image', 'video', 'audio', 'document',
          'template', 'interactive', 'reaction', 'location',
          'contacts', 'sticker', 'flow',
        ),
        allowNull: false,
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      media_url: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      media_mime_type: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      media_filename: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },
      media_size: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      template_name: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },
      template_language: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
      template_params: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      interactive_data: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      flow_response: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'sent', 'delivered', 'read', 'failed', 'received'),
        allowNull: false,
        defaultValue: 'pending',
      },
      error_code: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      error_message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      reply_to_message_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'messages',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      reply_to_wa_message_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      sent_by: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      campaign_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      cost_amount: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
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

    await queryInterface.addIndex('messages', ['organization_id'], {
      name: 'messages_organization_id',
    });
    await queryInterface.addIndex('messages', ['contact_id'], {
      name: 'messages_contact_id',
    });
    await queryInterface.addIndex('messages', ['wa_message_id'], {
      unique: true,
      name: 'messages_wa_message_id_unique',
    });
    await queryInterface.addIndex('messages', ['conversation_id'], {
      name: 'messages_conversation_id',
    });
    await queryInterface.addIndex('messages', ['campaign_id'], {
      name: 'messages_campaign_id',
    });
    await queryInterface.addIndex('messages', ['status'], {
      name: 'messages_status',
    });
    await queryInterface.addIndex('messages', ['direction'], {
      name: 'messages_direction',
    });
    await queryInterface.addIndex('messages', ['created_at'], {
      name: 'messages_created_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('messages');
  },
};
